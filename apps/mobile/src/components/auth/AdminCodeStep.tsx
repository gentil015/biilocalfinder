import { useState } from 'react';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Input } from '@/src/components/ui/Input';
import { Notice } from '@/src/components/ui/Notice';
import { authApi } from '@/src/services/api/endpoints/auth';
import { ApiError, toApiError } from '@/src/services/api/errors';
import type { AuthTokens } from '@/src/types/api';

export interface AdminCodeRequest {
  challenge: string;
  sentTo: string;
}

/** The answer to a right password of an admin; null for every other error. */
export function adminCodeRequest(error: unknown): AdminCodeRequest | null {
  if (!(error instanceof ApiError) || error.code !== 'ADMIN_CODE_REQUIRED') return null;
  const { challenge, sentTo } = error.body as Partial<AdminCodeRequest>;
  return challenge ? { challenge, sentTo: sentTo ?? 'your email' } : null;
}

/** In English, like the admin pages on the website. */
export function AdminCodeStep({ request, onSession, onBack }: { request: AdminCodeRequest; onSession: (tokens: AuthTokens) => Promise<void>; onBack: () => void }) {
  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (code.length !== 6) return setError('Type the 6 numbers from the email.');
    setBusy(true);
    setError(null);
    try {
      await onSession(await authApi.adminCode({ challenge: request.challenge, code }));
    } catch (err) {
      setError(toApiError(err).message);
      setCode('');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card variant="elevated" style={{ gap: 16 }}>
      <Input
        label="Admin code from the email"
        hint={`We sent it to ${request.sentTo}. It works for 10 minutes. Look in Spam too.`}
        value={code}
        onChangeText={(text) => setCode(text.replace(/\D/g, '').slice(0, 6))}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        placeholder="123456"
      />
      <Notice message={error} tone="error" />
      <Button label="Log in" fullWidth loading={busy} disabled={busy} onPress={() => void submit()} />
      <Button label="Go back and get a new code" variant="secondary" fullWidth disabled={busy} onPress={onBack} />
    </Card>
  );
}
