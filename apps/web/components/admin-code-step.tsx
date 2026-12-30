'use client';

import { useState } from 'react';
import { FormError, SubmitButton } from '@/components/auth-fields';
import { useAuth } from '@/components/auth-provider';
import { ApiError, authApi } from '@/lib/api';

export interface AdminCodeRequest {
  challenge: string;
  sentTo: string;
}

/** The answer to a right password of an admin; null for every other error. */
export function adminCodeRequest(err: unknown): AdminCodeRequest | null {
  if (!(err instanceof ApiError) || err.code !== 'ADMIN_CODE_REQUIRED') return null;
  const { challenge, sentTo } = err.data as Partial<AdminCodeRequest>;
  return challenge ? { challenge, sentTo: sentTo ?? 'your email' } : null;
}

/** In English, like the admin pages behind it. The login page sends the person on. */
export function AdminCodeStep({ request, onBack }: { request: AdminCodeRequest; onBack: () => void }) {
  const { login: adoptSession } = useAuth();
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (code.length !== 6) return setError('Type the 6 numbers from the email.');
    setBusy(true);
    setError(null);
    try {
      await adoptSession(await authApi.adminCode({ challenge: request.challenge, code }));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not log in. Try again.');
      setCode('');
      setBusy(false);
    }
  }

  return (
    <form noValidate onSubmit={submit} className="space-y-5">
      <div>
        <label htmlFor="admin-code" className="auth-label">Code from the email</label>
        <input
          id="admin-code"
          autoFocus
          type="text"
          inputMode="numeric"
          maxLength={7}
          autoComplete="one-time-code"
          placeholder="123456"
          value={code}
          onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
          aria-describedby="admin-code-hint"
          className="auth-input tabular"
        />
        <p id="admin-code-hint" className="hint">We sent it to {request.sentTo}. It works for 10 minutes. Look in Spam too.</p>
      </div>
      <FormError>{error}</FormError>
      <SubmitButton busy={busy} busyLabel="Checking…">Log in</SubmitButton>
      <button type="button" onClick={onBack} className="btn-secondary min-h-12 w-full">Go back and get a new code</button>
    </form>
  );
}
