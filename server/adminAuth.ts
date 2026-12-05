import crypto from 'node:crypto';

const DEFAULT_USER_SALT = '860d26cd938c2ce8a073deb9e5a4fef2';
const DEFAULT_USER_HASH =
  '15a5b7a54e562bc4e341f34df60b9bca177ce934de8cf7f79ed6e16627fa71a6';

const DEFAULT_PASS_SALT = 'aa739da582ae63c84793d30f1fe56659';
const DEFAULT_PASS_HASH =
  'a79050105833f5c4072aa964ae06e2f69dd2734560aaa46f760681bc6c644a139d4760e0616a5bcfa272906599e55022de3173c2e286edaa3c29da6f789b9302';

const SESSION_TTL_MS = 8 * 60 * 60 * 1000;

function sha256Digest(value: string): Buffer {
  return crypto.createHash('sha256').update(value, 'utf8').digest();
}

function safeEqualHex(aHex: string, bHex: string): boolean {
  const aBuf = Buffer.from(aHex, 'hex');
  const bBuf = Buffer.from(bHex, 'hex');
  if (aBuf.length === 0 || aBuf.length !== bBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(aBuf, bBuf);
}

export function verifyAdminCredentials(
  username: string,
  password: string,
  env: Record<string, string | undefined> = process.env,
): boolean {
  const normalizedUsername = username.trim();
  if (!normalizedUsername || !password) {
    return false;
  }

  const configuredUser = env.ADMIN_USERNAME?.trim();
  const configuredPass = env.ADMIN_PASSWORD;

  let userValid = false;
  if (configuredUser) {
    userValid = crypto.timingSafeEqual(
      sha256Digest(normalizedUsername),
      sha256Digest(configuredUser),
    );
  } else {
    const derivedUser = crypto
      .scryptSync(normalizedUsername, DEFAULT_USER_SALT, 32)
      .toString('hex');
    userValid = safeEqualHex(derivedUser, DEFAULT_USER_HASH);
  }

  let passValid = false;
  if (configuredPass && configuredPass.length > 0) {
    passValid = crypto.timingSafeEqual(
      sha256Digest(password),
      sha256Digest(configuredPass),
    );
  } else {
    const derivedPass = crypto
      .scryptSync(password, DEFAULT_PASS_SALT, 64)
      .toString('hex');
    passValid = safeEqualHex(derivedPass, DEFAULT_PASS_HASH);
  }

  return userValid && passValid;
}

interface TokenPayload {
  sub: string;
  jti: string;
  exp: number;
}

export interface AdminSessionStore {
  issueToken: (username: string, nowMs?: number) => { token: string; expiresAtMs: number };
  verifyToken: (token: string, nowMs?: number) => { username: string } | null;
  revokeToken: (token: string) => void;
}

export function extractBearerToken(authorizationHeader: unknown): string | null {
  if (typeof authorizationHeader !== 'string') return null;
  const match = /^Bearer\s+(\S+)$/i.exec(authorizationHeader.trim());
  return match ? match[1] : null;
}

function deriveDefaultSessionSecret(
  env: Record<string, string | undefined> = process.env,
): string {
  const explicitSecret = env.ADMIN_SESSION_SECRET?.trim();
  if (explicitSecret) {
    return explicitSecret;
  }
  const userKey = env.ADMIN_USERNAME?.trim() || DEFAULT_USER_HASH;
  const passKey = env.ADMIN_PASSWORD || DEFAULT_PASS_HASH;
  return crypto
    .createHmac('sha256', 'bila2-bakehouse-session-key-v1')
    .update(`${userKey}:${passKey}`, 'utf8')
    .digest('hex');
}

export function createAdminSessionStore(
  signingSecret: string = deriveDefaultSessionSecret(),
): AdminSessionStore {
  const revokedSessions = new Map<string, number>();

  function pruneExpired(nowMs: number) {
    for (const [jti, exp] of revokedSessions.entries()) {
      if (exp <= nowMs) {
        revokedSessions.delete(jti);
      }
    }
  }

  function signPayload(encodedPayload: string): string {
    return crypto
      .createHmac('sha256', signingSecret)
      .update(encodedPayload)
      .digest('base64url');
  }

  function decodeAndVerify(token: string, nowMs: number): TokenPayload | null {
    const parts = token.split('.');
    if (parts.length !== 2) return null;

    const [encodedPayload, signature] = parts;
    if (!encodedPayload || !signature) return null;

    const expectedSig = signPayload(encodedPayload);
    const sigBuf = Buffer.from(signature, 'utf8');
    const expectedBuf = Buffer.from(expectedSig, 'utf8');
    if (sigBuf.length !== expectedBuf.length) {
      return null;
    }
    if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) {
      return null;
    }

    try {
      const parsed = JSON.parse(
        Buffer.from(encodedPayload, 'base64url').toString('utf8'),
      ) as Partial<TokenPayload>;

      if (
        typeof parsed.sub !== 'string' ||
        typeof parsed.jti !== 'string' ||
        typeof parsed.exp !== 'number'
      ) {
        return null;
      }

      if (parsed.exp <= nowMs || revokedSessions.has(parsed.jti)) {
        return null;
      }

      return { sub: parsed.sub, jti: parsed.jti, exp: parsed.exp };
    } catch {
      return null;
    }
  }

  return {
    issueToken(username: string, nowMs: number = Date.now()) {
      pruneExpired(nowMs);
      const jti = crypto.randomUUID();
      const expiresAtMs = nowMs + SESSION_TTL_MS;

      const payload: TokenPayload = {
        sub: username.trim(),
        jti,
        exp: expiresAtMs,
      };
      const encodedPayload = Buffer.from(JSON.stringify(payload), 'utf8').toString(
        'base64url',
      );
      const sig = signPayload(encodedPayload);
      return { token: `${encodedPayload}.${sig}`, expiresAtMs };
    },

    verifyToken(token: string, nowMs: number = Date.now()) {
      const verified = decodeAndVerify(token, nowMs);
      return verified ? { username: verified.sub } : null;
    },

    revokeToken(token: string) {
      const parts = token.split('.');
      if (parts.length !== 2) return;
      const [encodedPayload, signature] = parts;
      if (!encodedPayload || !signature) return;

      const expectedSig = signPayload(encodedPayload);
      const sigBuf = Buffer.from(signature, 'utf8');
      const expectedBuf = Buffer.from(expectedSig, 'utf8');
      if (
        sigBuf.length !== expectedBuf.length ||
        !crypto.timingSafeEqual(sigBuf, expectedBuf)
      ) {
        return;
      }

      try {
        const parsed = JSON.parse(
          Buffer.from(encodedPayload, 'base64url').toString('utf8'),
        ) as Partial<TokenPayload>;
        if (typeof parsed.jti === 'string' && typeof parsed.exp === 'number') {
          revokedSessions.set(parsed.jti, parsed.exp);
        }
      } catch {
        // Ignore malformed token on logout
      }
    },
  };
}

export interface LoginRateLimiter {
  isBlocked: (key: string, nowMs?: number) => boolean;
  recordFailure: (key: string, nowMs?: number) => void;
  reset: (key: string) => void;
}

export function createLoginRateLimiter(
  maxAttempts: number = 8,
  windowMs: number = 10 * 60 * 1000,
): LoginRateLimiter {
  const attempts = new Map<string, { count: number; resetAtMs: number }>();

  return {
    isBlocked(key: string, nowMs: number = Date.now()) {
      const record = attempts.get(key);
      if (!record) return false;
      if (record.resetAtMs <= nowMs) {
        attempts.delete(key);
        return false;
      }
      return record.count >= maxAttempts;
    },

    recordFailure(key: string, nowMs: number = Date.now()) {
      const existing = attempts.get(key);
      if (!existing || existing.resetAtMs <= nowMs) {
        attempts.set(key, { count: 1, resetAtMs: nowMs + windowMs });
        return;
      }
      attempts.set(key, {
        count: existing.count + 1,
        resetAtMs: existing.resetAtMs,
      });
    },

    reset(key: string) {
      attempts.delete(key);
    },
  };
}
