'use client';

import { GoogleLogin, GoogleOAuthProvider } from '@react-oauth/google';
import { useState } from 'react';
import { CheckCircle2, LoaderCircle, Mail, Unlink } from 'lucide-react';
import { ApiError, authApi, type GoogleLinkStatus } from '@/lib/api';
import { useI18n } from '@/components/locale-provider';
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
  const { translateMessage: tr } = useI18n();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);
  const [disconnectOpen, setDisconnectOpen] = useState(false);
  const [password, setPassword] = useState('');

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
          ? `Google is now connected as ${status.googleEmail}. You can use it to log in next time.`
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
        text: 'Google was disconnected. Use your email and password to log in.',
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
      <h2 className="card-title px-4 pb-1 pt-4">{tr('Logging in')}</h2>

      <div className="divide-y divide-ink-200">
        <div className="flex min-h-14 flex-wrap items-center gap-x-3.5 gap-y-2 px-4 py-3">
          <Mail className="h-5 w-5 shrink-0 text-ink-500" aria-hidden="true" />
          <div className="min-w-0 flex-1">
            <p className="text-md font-semibold text-ink-900">{tr('Email and password')}</p>
            <p className="mt-0.5 truncate text-sm text-ink-600">{user.email}</p>
          </div>
          {hasPassword ? (
            <span className="badge badge-success">{tr('On')}</span>
          ) : (
            <span className="badge badge-warning">{tr('No password')}</span>
          )}
        </div>

        <div className="flex min-h-14 flex-wrap items-center gap-x-3.5 gap-y-2 px-4 py-3">
          <GoogleGlyph className="h-5 w-5 shrink-0" />
          <div className="min-w-0 flex-1">
            <p className="text-md font-semibold text-ink-900">Google</p>
            <p className="mt-0.5 truncate text-sm text-ink-600">
              {linked
                ? googleEmail ?? tr('Connected')
                : tr('Not connected')}
            </p>
          </div>

          {linked ? (
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-success-50 px-2.5 py-1 text-xs font-semibold text-success-700">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                {tr('Connected')}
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
                {tr('Disconnect')}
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
                  shape="rectangular"
                  size="large"
                  text="continue_with"
                  width="240"
                />
              </GoogleOAuthProvider>
            </div>
          ) : (
            <span className="text-sm font-medium text-ink-500">{tr('Not available')}</span>
          )}
        </div>
      </div>

      {message && (
        <div className="px-5 pb-1 pt-3 sm:px-6">
          <div
            className={`alert ${message.tone === 'success' ? 'alert-success' : 'alert-error'}`}
            role="status"
            aria-live="polite"
          >
            <span>{tr(message.text)}</span>
          </div>
        </div>
      )}

      {disconnectOpen && (
        <div className="mx-5 my-4 rounded-lg border border-ink-200 bg-ink-25/70 p-4 sm:mx-6">
          <p className="text-sm font-semibold text-ink-900">{tr('Disconnect Google?')}</p>
          <p className="mt-1 text-sm text-ink-600">
            {tr('You can still log in with your email and password.')}{' '}
            {hasPassword
              ? tr('Enter your password to confirm.')
              : tr('Set a password first, or you could not log in.')}
          </p>

          {hasPassword ? (
            <input
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={tr('Password')}
              className="mt-3"
              aria-label={tr('Password')}
            />
          ) : null}

          <div className="mt-3 flex gap-2">
            <button
              type="button"
              className="btn-danger"
              disabled={busy || (hasPassword && !password)}
              onClick={() => void disconnect()}
            >
              {busy ? (
                <>
                  <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
                  {tr('Saving…')}
                </>
              ) : (
                tr('Disconnect')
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
              {tr('Cancel')}
            </button>
          </div>
        </div>
      )}

    </section>
  );
}
