import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createAdminSessionStore,
  createLoginRateLimiter,
  extractBearerToken,
  verifyAdminCredentials,
} from './adminAuth';

test('verifyAdminCredentials accepts configured admin account and rejects wrong credentials', () => {
  assert.equal(verifyAdminCredentials('bilabila6', '666666', {}), true);
  assert.equal(verifyAdminCredentials('  bilabila6  ', '666666', {}), true);

  assert.equal(verifyAdminCredentials('bilabila6', '123456', {}), false);
  assert.equal(verifyAdminCredentials('admin', '666666', {}), false);
  assert.equal(verifyAdminCredentials('', '', {}), false);
  assert.equal(verifyAdminCredentials('bilabila6', '', {}), false);
});

test('verifyAdminCredentials allows server env overrides when configured', () => {
  const customEnv = {
    ADMIN_USERNAME: 'headbaker',
    ADMIN_PASSWORD: 'custom-secret-password',
  };

  assert.equal(
    verifyAdminCredentials('headbaker', 'custom-secret-password', customEnv),
    true,
  );
  assert.equal(verifyAdminCredentials('bilabila6', '666666', customEnv), false);
});

test('admin session store issues, verifies, rejects tampered/expired tokens, and revokes on logout', () => {
  const store = createAdminSessionStore('test-signing-secret');
  const startMs = 1_700_000_000_000;

  const { token, expiresAtMs } = store.issueToken('bilabila6', startMs);
  assert.ok(token.includes('.'));
  assert.ok(expiresAtMs > startMs);

  assert.deepEqual(store.verifyToken(token, startMs + 1000), {
    username: 'bilabila6',
  });
  assert.equal(store.verifyToken(`${token}tamper`, startMs + 1000), null);
  assert.equal(store.verifyToken(token, expiresAtMs + 1), null);

  const second = store.issueToken('bilabila6', startMs);
  assert.deepEqual(store.verifyToken(second.token, startMs + 100), {
    username: 'bilabila6',
  });
  store.revokeToken(second.token);
  assert.equal(store.verifyToken(second.token, startMs + 100), null);

  // Separate store instances with default config verify each other's tokens (multi-instance safe)
  const instanceA = createAdminSessionStore();
  const instanceB = createAdminSessionStore();
  const issuedByA = instanceA.issueToken('bilabila6', startMs);
  assert.deepEqual(instanceB.verifyToken(issuedByA.token, startMs + 1000), {
    username: 'bilabila6',
  });

  assert.equal(extractBearerToken(`Bearer ${token}`), token);
  assert.equal(extractBearerToken('Basic abc'), null);
  assert.equal(extractBearerToken(undefined), null);
});

test('login rate limiter blocks repeated failures and clears after reset or window expiry', () => {
  const limiter = createLoginRateLimiter(3, 60_000);
  const t0 = 1_700_000_000_000;

  assert.equal(limiter.isBlocked('127.0.0.1', t0), false);
  limiter.recordFailure('127.0.0.1', t0);
  limiter.recordFailure('127.0.0.1', t0 + 100);
  assert.equal(limiter.isBlocked('127.0.0.1', t0 + 200), false);
  limiter.recordFailure('127.0.0.1', t0 + 300);
  assert.equal(limiter.isBlocked('127.0.0.1', t0 + 400), true);

  assert.equal(limiter.isBlocked('127.0.0.1', t0 + 60_001), false);

  limiter.recordFailure('10.0.0.5', t0);
  limiter.recordFailure('10.0.0.5', t0);
  limiter.recordFailure('10.0.0.5', t0);
  assert.equal(limiter.isBlocked('10.0.0.5', t0 + 10), true);
  limiter.reset('10.0.0.5');
  assert.equal(limiter.isBlocked('10.0.0.5', t0 + 20), false);
});
