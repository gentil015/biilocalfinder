'use client';

import { GoogleLogin, GoogleOAuthProvider } from '@react-oauth/google';
import { useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  LoaderCircle,
  LockKeyhole,
  Mail,
  ShieldCheck,
  Unlink,
} from 'lucide-react';
import { ApiError, authApi, type GoogleLinkStatus } from '@/lib/api';
import { useAuth } from '@/components/auth-provider';

function GoogleGlyph({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.52 12.27c0-.82-.07-1.6-.21-2.36H12v4.47h6.46a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.58-5.17 3.58-8.73Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.96-1.07 7.95-2.9l-3.88-3.01c-1.08.72-2.45 1.15-4.07 1.15-3.13 0-5.78-2.11-6.73-4.96H1.26v3.11A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.28A7.2 7.2 0 0 1 4.89 12c0-.79.14-1.56.38-2.28V6.61H1.26A12 12 0 0 0 0 12c0 1.94.46 3.77 1.26 5.39l4.01-3.11Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.26 6.61l4.01 3.11C6.22 6.87 8.87 4.76 12 4.76Z"
      />
    </svg>
  );
}

export function ConnectedAccounts() {
  const clientId = process.env.NEXT_PUBLIC_GOOGLE_WEB_CLIENT_ID;
  const { user, refresh } = useAuth();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [disconnectOpen, setDisconnectOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  if (!user) return null;

  const linked = Boolean(user.googleLinked);
  // Older API responses do not send hasPassword; treat that as "has one" and
  // let the server reject the unlink if it turns out to be Google-only.
  const hasPassword = user.hasPassword !== false;
  const googleEmail = user.googleEmail ?? null;

  async function connect(idToken: string) {
    setBusy(true);
    setMessage(null);
    try {
      const status: GoogleLinkStatus = await authApi.googleConnect({ idToken });
      await refresh();
      setMessage({
        tone: 'success',
        text: status.googleEmail
          ? `Google is now connected as ${status.googleEmail}. You can use it to sign in next time.`
          : 'Google is now connected to your account.',
      });
    } catch (err) {
      setMessage({
        tone: 'error',
        text: err instanceof ApiError ? err.message : 'Could not connect Google. Please try again.',
      });
    } finally {
      setBusy(false);
    }
  }

  async function disconnect() {
    setBusy(true);
    setMessage(null);
    try {
      await authApi.googleDisconnect(hasPassword ? { password } : {});
      await refresh();
      setDisconnectOpen(false);
      setPassword('');
      setMessage({
        tone: 'success',
        text: 'Google was disconnected. Use your email and password to sign in.',
      });
    } catch (err) {
      setMessage({
        tone: 'error',
        text: err instanceof ApiError ? err.message : 'Could not disconnect Google. Please try again.',
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="surface-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ink-900/10 px-5 py-4">
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-ink-100 text-ink-600">
            <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          </span>
          <h2 className="card-title">Sign-in &amp; security</h2>
        </div>
        <span className="text-2xs font-bold uppercase tracking-[0.14em] text-ink-400">
          How you sign in
        </span>
      </div>

      <div className="divide-y divide-ink-100">
        <div className="flex flex-wrap items-center gap-4 px-5 py-4 sm:px-6">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-ink-50 text-ink-600">
            <Mail className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-ink-900">Email &amp; password</p>
            <p className="mt-0.5 truncate text-xs text-ink-500">{user.email}</p>
          </div>
          {hasPassword ? (
            <span className="badge badge-success">Password set</span>
          ) : (
            <span className="badge badge-warning">No password</span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-4 px-5 py-4 sm:px-6">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-ink-200 bg-white">
            <GoogleGlyph />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-ink-900">Google</p>
            <p className="mt-0.5 truncate text-xs text-ink-500">
              {linked
                ? `Connected${googleEmail ? ` as ${googleEmail}` : ''}`
                : 'Not connected. Use your Google account to sign in faster.'}
            </p>
          </div>

          {linked ? (
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-success-50 px-2.5 py-1 text-2xs font-bold uppercase tracking-[0.08em] text-success-700">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                Connected
              </span>
              <button
                type="button"
                onClick={() => {
                  setDisconnectOpen(true);
                  setMessage(null);
                }}
                className="btn-secondary btn-sm border-ink-200 text-ink-700 hover:border-danger-200 hover:bg-danger-50 hover:text-danger-700"
                disabled={busy}
              >
                <Unlink className="h-4 w-4" aria-hidden="true" />
                Disconnect
              </button>
            </div>
          ) : clientId ? (
            <div className={busy ? 'pointer-events-none opacity-60' : ''}>
              <GoogleOAuthProvider clientId={clientId}>
                <GoogleLogin
                  onSuccess={(credentialResponse) => {
                    const idToken = credentialResponse.credential;
                    if (!idToken) {
                      setMessage({ tone: 'error', text: 'Google did not return a credential.' });
                      return;
                    }
                    void connect(idToken);
                  }}
                  onError={() =>
                    setMessage({ tone: 'error', text: 'Google sign-in was cancelled or failed.' })
                  }
                  theme="outline"
                  shape="pill"
                  size="large"
                  text="continue_with"
                  width="240"
                />
              </GoogleOAuthProvider>
            </div>
          ) : (
            <span className="text-xs font-medium text-ink-400">Google is not configured</span>
          )}
        </div>
      </div>

      {message && (
        <div className="px-5 pb-1 pt-3 sm:px-6">
          <div
            className={`flex items-start gap-3 rounded-2xl border px-4 py-3 text-sm ${
              message.tone === 'success'
                ? 'border-success-200/80 bg-success-50/90 text-success-800'
                : 'border-danger-200/80 bg-danger-50/90 text-danger-700'
            }`}
            role="status"
            aria-live="polite"
          >
            {message.tone === 'success' ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            ) : (
              <span className="mt-0.5 h-1.5 w-1.5 shrink-0 rounded-full bg-danger-500" aria-hidden="true" />
            )}
            <span>{message.text}</span>
          </div>
        </div>
      )}

      {disconnectOpen && (
        <div className="mx-5 my-4 rounded-2xl border border-ink-200 bg-ink-25/70 p-4 sm:mx-6">
          <p className="text-sm font-semibold text-ink-900">Disconnect Google?</p>
          <p className="mt-1 text-xs leading-relaxed text-ink-600">
            You will still be able to sign in with your email and password.
            {hasPassword
              ? ' Confirm with your password to remove Google from this account.'
              : ' Set a password first, otherwise you would have no way to sign in.'}
          </p>

          {hasPassword ? (
            <div className="group relative mt-3">
              <LockKeyhole
                className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-ink-400"
                aria-hidden="true"
              />
              <input
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Your account password"
                className="auth-input auth-input-with-toggle"
                aria-label="Account password"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-xl text-ink-400 transition hover:text-ink-700"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="h-[18px] w-[18px]" /> : <Eye className="h-[18px] w-[18px]" />}
              </button>
            </div>
          ) : null}

          <div className="mt-3 flex gap-2">
            <button
              type="button"
              className="btn-primary btn-sm bg-danger-600 hover:bg-danger-700"
              disabled={busy || (hasPassword && !password)}
              onClick={() => void disconnect()}
            >
              {busy ? (
                <>
                  <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Disconnecting…
                </>
              ) : (
                'Disconnect Google'
              )}
            </button>
            <button
              type="button"
              className="btn-secondary btn-sm"
              disabled={busy}
              onClick={() => {
                setDisconnectOpen(false);
                setPassword('');
              }}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      <p className="flex items-start gap-2 border-t border-ink-100 px-5 py-3.5 text-xs leading-relaxed text-ink-400 sm:px-6">
        <LockKeyhole className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-600/80" aria-hidden="true" />
        <span>
          Linking Google never changes your password. We only use it to verify that you own this
          account when you choose &ldquo;Continue with Google&rdquo;.
        </span>
      </p>
    </section>
  );
}
