import { ApiError } from '@/lib/api';

export const REACTIONS = ['👍', '❤️', '😂', '😮', '😢', '🙏'];
export const EDIT_WINDOW_MS = 15 * 60_000;
export const MAX_FILES = 5;

export interface ChatLocation {
  latitude: number;
  longitude: number;
  label?: string;
}

export interface OutboxFile {
  file: File;
  url: string;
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
  replyTo?: any;
  files?: OutboxFile[];
  attachments?: { storageKey: string; fileName?: string; durationMs?: number }[];
}

export function newClientMessageId(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

/** Adds or replaces messages by id and keeps them in the order they were sent. */
export function mergeMessages(current: any[], incoming: any[]): any[] {
  if (incoming.length === 0) return current;
  const byId = new Map(current.map((message) => [message.id, message]));
  let changed = false;
  for (const message of incoming) {
    const known = byId.get(message.id);
    // Live events and catch-up can arrive out of order; the newest version wins.
    if (known && known.updatedAt && message.updatedAt && known.updatedAt >= message.updatedAt) continue;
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

const OUTBOX_PREFIX = 'bii.outbox.';
const outboxKey = (userId: string, conversationId: string) => `${OUTBOX_PREFIX}${userId}.${conversationId}`;

// Unsent words and places survive closing the page. Files cannot be stored
// this way, so a photo still waiting is only kept while the page is open.
export function saveOutbox(userId: string, conversationId: string, items: OutboxItem[]) {
  try {
    const kept = items
      .filter((item) => !item.files?.length || item.attachments?.length)
      .map(({ files: _files, ...item }) => item);
    const key = outboxKey(userId, conversationId);
    if (kept.length) localStorage.setItem(key, JSON.stringify(kept));
    else localStorage.removeItem(key);
  } catch {
    // Storage full or blocked: the message still sends while the page is open.
  }
}

export function loadOutbox(userId: string, conversationId: string): OutboxItem[] {
  try {
    const items = JSON.parse(localStorage.getItem(outboxKey(userId, conversationId)) ?? '[]');
    return Array.isArray(items)
      ? items.map((item) => ({ ...item, status: item.status === 'failed' ? 'failed' : 'waiting' }))
      : [];
  } catch {
    return [];
  }
}

export function clearOutboxes() {
  try {
    Object.keys(localStorage)
      .filter((key) => key.startsWith(OUTBOX_PREFIX))
      .forEach((key) => localStorage.removeItem(key));
  } catch {
    // Nothing stored.
  }
}

/** One line that describes a message in lists, replies and quotes. */
export function messagePreview(message: any, tr: (text: string) => string): string {
  if (!message) return tr('No messages yet');
  if (message.deletedAt) return tr('Message deleted');
  if (message.latitude != null) return `📍 ${message.locationLabel || tr('Location')}`;
  if (message.kind === 'PRICE_OFFER') return tr('Price offer');
  if (message.kind === 'PRICE_AGREEMENT') return tr('Price agreed');
  if (message.kind === 'BOOKING_CONFIRMED') return tr('Booking confirmed');
  const text = message.body?.trim();
  if (text) return text;
  const file = message.attachments?.[0];
  if (!file) return tr('No messages yet');
  if (file.mimeType?.startsWith('audio/')) return `🎤 ${tr('Voice message')}`;
  if (file.mimeType?.startsWith('video/')) return tr('Video');
  if (file.mimeType === 'application/pdf') return `📄 ${file.fileName || tr('Document')}`;
  return tr('Photo');
}

export function directionsUrl(latitude: number, longitude: number): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`;
}

export function clock(ms: number): string {
  const seconds = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}
