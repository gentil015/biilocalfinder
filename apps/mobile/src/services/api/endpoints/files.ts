import { apiRequest } from '../client';

export interface PickedFile {
  uri: string;
  name?: string | null;
  fileName?: string | null;
  type?: string | null;
  mimeType?: string | null;
}

function toForm(file: PickedFile): FormData {
  const form = new FormData();
  const name = file.name ?? file.fileName ?? file.uri.split('/').pop() ?? 'upload.jpg';
  const lowerName = name.toLowerCase();
  const mimeType = file.mimeType ?? file.type ?? (
    lowerName.endsWith('.png') ? 'image/png'
      : lowerName.endsWith('.webp') ? 'image/webp'
        : 'image/jpeg'
  );
  form.append('file', {
    uri: file.uri,
    name,
    type: mimeType,
  } as unknown as Blob);
  return form;
}

export const filesApi = {
  uploadImage: (file: PickedFile) =>
    apiRequest<{ key: string; url: string }>('/files/upload', {
      method: 'POST',
      body: toForm(file),
      timeoutMs: 120_000,
    }),
  uploadVideo: (file: PickedFile) =>
    apiRequest<{ key: string; url: string }>('/files/upload-video', {
      method: 'POST',
      body: toForm(file),
      timeoutMs: 180_000,
    }),
  uploadVerificationDocument: (file: PickedFile) =>
    apiRequest<{ storageKey: string; mimeType: string; sizeBytes: number; originalName: string }>(
      '/provider/verification/documents',
      { method: 'POST', body: toForm(file), timeoutMs: 120_000 },
    ),
  uploadQuoteAttachment: (file: PickedFile) =>
    apiRequest<{ storageKey: string; url: string; fileName: string; mimeType: string }>('/quotes/attachments', {
      method: 'POST',
      body: toForm(file),
      timeoutMs: 120_000,
    }),
  uploadReviewPhoto: (file: PickedFile) =>
    apiRequest<{ storageKey: string; url: string }>('/reviews/photos', {
      method: 'POST',
      body: toForm(file),
      timeoutMs: 120_000,
    }),
  uploadMessageAttachment: (conversationId: string, file: PickedFile) =>
    apiRequest<{ storageKey: string; url: string; mimeType: string; sizeBytes: number }>(
      `/conversations/${conversationId}/attachments`,
      { method: 'POST', body: toForm(file), timeoutMs: 180_000 },
    ),
};
