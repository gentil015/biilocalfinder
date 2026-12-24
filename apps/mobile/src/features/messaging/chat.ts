import type { ChatMessage } from '@/src/types/api';
import { ApiError } from '@/src/services/api/errors';

export const REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🙏'];
export const EDIT_WINDOW_MS = 15 * 60_000;
export const MAX_FILES = 5;
// The live server refuses bigger uploads, so say so before a long wait.
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;

export interface ChatLocation {
  latitude: number;
  longitude: number;
  label?: string;
}

export interface OutboxFile {
  uri: string;
  name: string;
  type: string;
  durationMs?: number;
}

/** A message on its way out. It stays here until the server confirms it. */
export interface OutboxItem {
  clientMessageId: string;
  createdAt: string;
  status: 'sending' | 'waiting' | 'failed';
  error?: string;
  attempts?: number;
  body?: string;
  location?: ChatLocation;
  replyTo?: ChatMessage;
  files?: OutboxFile[];
  attachments?: Array<{ storageKey: string; durationMs?: number }>;
}

export function newClientMessageId(): string {
  const part = () => Math.random().toString(36).slice(2, 12);
  return `${Date.now().toString(36)}-${part()}-${part()}`;
}

/** Adds or replaces messages by id and keeps them in the order they were sent. */
export function mergeMessages(current: ChatMessage[], incoming: ChatMessage[]): ChatMessage[] {
  if (!incoming.length) return current;
  const byId = new Map(current.map((message) => [message.id, message]));
  let changed = false;
  for (const message of incoming) {
    const known = byId.get(message.id);
    // Live events and catch-up can arrive out of order; the newest version wins.
    if (known?.updatedAt && message.updatedAt && known.updatedAt >= message.updatedAt) continue;
    byId.set(message.id, message);
    changed = true;
  }
  if (!changed) return current;
  return [...byId.values()].sort((a, b) => (a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0));
}

/** True when trying again later can work: no network, busy or restarting server. */
export function isTemporary(error: unknown): boolean {
  if (!(error instanceof ApiError)) return true;
  return !error.status || error.status >= 500 || error.status === 408 || error.status === 429;
}

/** One line that describes a message in lists, replies and quotes. */
export function messagePreview(message: ChatMessage | null | undefined, t: (key: any) => string): string {
  if (!message) return t('messaging.noMessagesPreview');
  if (message.deletedAt) return t('core.chatDeleted');
  if (message.latitude != null) return `📍 ${message.locationLabel || t('core.chatLocation')}`;
  if (message.kind === 'PRICE_OFFER') return t('pricing.servicePriceOffer');
  if (message.kind === 'PRICE_AGREEMENT') return t('pricing.priceAgreed');
  if (message.kind === 'BOOKING_CONFIRMED') return t('pricing.bookingConfirmed');
  const text = message.body?.trim();
  if (text) return text;
  const file = message.attachments?.[0];
  if (!file) return t('messaging.noMessagesPreview');
  if (file.mimeType?.startsWith('audio/')) return `🎤 ${t('core.chatVoice')}`;
  if (file.mimeType?.startsWith('video/')) return t('messaging.video');
  if (file.mimeType === 'application/pdf') return `📄 ${file.fileName || t('core.chatDocument')}`;
  return t('messaging.photo');
}

export function directionsUrl(latitude: number, longitude: number): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`;
}

export function clock(ms: number): string {
  const seconds = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

export const TILE = 256;

/** Position of a place on the flat world map, in pixels, at a zoom level. */
export function toPixels({ latitude, longitude }: ChatLocation, zoom: number) {
  const scale = 2 ** zoom * TILE;
  const sin = Math.sin((latitude * Math.PI) / 180);
  return {
    x: ((longitude + 180) / 360) * scale,
    y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * scale,
  };
}

export function fromPixels({ x, y }: { x: number; y: number }, zoom: number): ChatLocation {
  const scale = 2 ** zoom * TILE;
  const n = Math.PI - (2 * Math.PI * y) / scale;
  return {
    latitude: (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n))),
    longitude: (x / scale) * 360 - 180,
  };
}
