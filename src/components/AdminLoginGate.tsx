import { useState } from 'react';
import { ArrowLeft, Eye, EyeOff, ShieldUser } from 'lucide-react';

interface AdminLoginGateProps {
  onSuccess: (token: string, username: string) => void;
  onExitToStorefront: () => void;
  signedOutNotice?: boolean;
}

const STATIC_USER_SALT = 'a7f11298fc9514086f1aab07e5c0cfb2';
const STATIC_USER_HASH =
  '04ca40d7e6f41d7e5a1b8cc7ab89837a6ea4def6c66026d8dd412dcb2bb52c9b';
const STATIC_PASS_SALT = 'fdd8575727b367a2dbbd25dcf7ff1232';
const STATIC_PASS_HASH =
  '3a6871160ce068e0d0d8a94ee75a63a05b98faeeb9a311da724d8614468bc23a';

function constantTimeHexEqual(a: string, b: string): boolean {
  if (a.length === 0 || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function pbkdf2Hex(value: string, salt: string): Promise<string> {
  const subtle = window.crypto?.subtle;
  if (!subtle) return '';
  const enc = new TextEncoder();
  const key = await subtle.importKey(
    'raw',
    enc.encode(value),
    'PBKDF2',
    false,
    ['deriveBits'],
  );
  const bits = await subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: enc.encode(salt),
      iterations: 100_000,
      hash: 'SHA-256',
    },
    key,
    256,
  );
  return Array.from(new Uint8Array(bits))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function verifyStaticFallbackCredentials(
  username: string,
  password: string,
): Promise<boolean> {
  try {
    const [uHex, pHex] = await Promise.all([
      pbkdf2Hex(username, STATIC_USER_SALT),
      pbkdf2Hex(password, STATIC_PASS_SALT),
    ]);
    return (
      constantTimeHexEqual(uHex, STATIC_USER_HASH) &&
      constantTimeHexEqual(pHex, STATIC_PASS_HASH)
    );
  } catch {
    return false;
  }
}

export function AdminLoginGate({
  onSuccess,
  onExitToStorefront,
  signedOutNotice = false,
}: AdminLoginGateProps) {
  const [username, setUsername] = useState<string>('');
  const [password, setPassword] = useState<string>('');
  const [showPassword, setShowPassword] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const trimmedUser = username.trim();

    if (!trimmedUser || !password) {
      setErrorMessage('Please enter both username and password.');
      return;
    }

    setErrorMessage('');
    setIsSubmitting(true);

    try {
      if (window.location.protocol !== 'file:') {
        try {
          const response = await fetch('/api/admin/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              username: trimmedUser,
              password,
            }),
          });

          const contentType = response.headers.get('content-type') || '';
          const isJsonApiResponse = contentType
            .toLowerCase()
            .includes('application/json');

          if (isJsonApiResponse) {
            const payload = (await response.json().catch(() => ({}))) as {
              token?: string;
              username?: string;
              error?: string;
            };

            if (!response.ok || !payload.token) {
              setErrorMessage(
                payload.error || 'Invalid username or password.',
              );
              return;
            }

            setPassword('');
            onSuccess(payload.token, payload.username || trimmedUser);
            return;
          }
        } catch {
          // Network/API unavailable on static-only deploy — fall through to static PBKDF2 check
        }
      }

      const validStatic = await verifyStaticFallbackCredentials(
        trimmedUser,
        password,
      );
      if (!validStatic) {
        setErrorMessage('Invalid username or password.');
        return;
      }

      setPassword('');
      onSuccess(`static-session.${Date.now()}`, trimmedUser);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      data-testid="admin-login-gate"
      className="min-h-screen flex flex-col bg-[#F7F6F3] text-[#18181B]"
    >
      <header className="h-16 bg-white/95 backdrop-blur-sm border-b border-black/[0.08]">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-8 flex items-center justify-between gap-3">
          <span className="font-display font-semibold text-base sm:text-lg text-[#18181B] truncate">
            Bila² Bakehouse
          </span>
          <button
            type="button"
            onClick={onExitToStorefront}
            className="inline-flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 min-h-10 text-xs sm:text-sm font-medium text-[#18181B] bg-white border border-black/15 hover:border-[#18181B] rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2D4A3E]"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to Storefront</span>
          </button>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md bg-white border border-black/[0.08] rounded-lg p-6 sm:p-8 space-y-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-[#2D4A3E]">
              <ShieldUser className="w-4 h-4" aria-hidden="true" />
              <span>Staff Access Only</span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#18181B]">
              Admin Sign In
            </h1>
            <p className="text-sm text-[#52525B]">
              Enter your staff username and password to manage pickup orders,
              kitchen notes, stock watch, and bake schedule.
            </p>
          </div>

          {signedOutNotice && !errorMessage && (
            <div
              role="status"
              className="px-3.5 py-2.5 text-xs font-medium text-[#2D4A3E] bg-[#EFECE6] border border-[#2D4A3E]/20 rounded-md"
            >
              You have signed out of the admin counter view.
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="admin-username"
                className="block text-xs font-medium text-[#18181B]"
              >
                Username
              </label>
              <input
                id="admin-username"
                name="username"
                type="text"
                autoComplete="username"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                value={username}
                onChange={(e) => {
                  setUsername(e.target.value);
                  if (errorMessage) setErrorMessage('');
                }}
                placeholder="Enter staff username"
                className="w-full px-3.5 py-2.5 min-h-11 text-sm bg-white border border-black/15 rounded-md text-[#18181B] placeholder:text-[#52525B]/65 focus:outline-none focus:border-[#2D4A3E]"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="admin-password"
                className="block text-xs font-medium text-[#18181B]"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="admin-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errorMessage) setErrorMessage('');
                  }}
                  placeholder="Enter password"
                  className="w-full pl-3.5 pr-11 py-2.5 min-h-11 text-sm bg-white border border-black/15 rounded-md text-[#18181B] placeholder:text-[#52525B]/65 focus:outline-none focus:border-[#2D4A3E]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-1.5 top-1/2 -translate-y-1/2 w-9 h-9 inline-flex items-center justify-center rounded text-[#52525B] hover:text-[#18181B] hover:bg-[#EFECE6] transition-colors cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <Eye className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            {errorMessage && (
              <p
                role="alert"
                data-testid="admin-login-error"
                className="text-xs font-medium text-[#B91C1C]"
              >
                {errorMessage}
              </p>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-2.5 px-4 min-h-11 text-sm font-medium text-white bg-[#18181B] hover:bg-[#2D4A3E] disabled:opacity-60 rounded-md transition-colors cursor-pointer disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2D4A3E]"
            >
              {isSubmitting ? 'Verifying...' : 'Sign In to Admin'}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}
