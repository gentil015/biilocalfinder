import { apiRequest } from '../client';

export const voiceApi = {
  enabled: () => apiRequest<{ enabled: boolean }>('/voice', { auth: false }).then((answer) => answer.enabled),
  /** Kinyarwanda speech to text. The recording is not kept. */
  toText: (file: { uri: string; name: string; type: string }) => {
    const form = new FormData();
    form.append('file', file as unknown as Blob);
    return apiRequest<{ text: string }>('/voice/text', { method: 'POST', body: form, auth: false, timeoutMs: 45_000 });
  },
};
