import { cacheStore } from '@/src/services/storage/token-store';

const KEY = 'messaging.preferences';

interface LocalMessagingPreferences {
  muted: string[];
  hidden: string[];
}

const empty: LocalMessagingPreferences = { muted: [], hidden: [] };
let cached: LocalMessagingPreferences | null = null;

async function read(): Promise<LocalMessagingPreferences> {
  if (cached) return cached;
  const stored = await cacheStore.get<Partial<LocalMessagingPreferences>>(KEY);
  cached = {
    muted: Array.isArray(stored?.muted) ? stored.muted : [],
    hidden: Array.isArray(stored?.hidden) ? stored.hidden : [],
  };
  return cached;
}

async function write(value: LocalMessagingPreferences) {
  cached = value;
  await cacheStore.set(KEY, value);
}

export const messagingPreferences = {
  async snapshot() {
    return read();
  },
  async isMuted(conversationId: string) {
    const value = await read();
    return value.muted.includes(conversationId);
  },
  async toggleMuted(conversationId: string) {
    const value = await read();
    const muted = value.muted.includes(conversationId)
      ? value.muted.filter((id) => id !== conversationId)
      : [...value.muted, conversationId];
    await write({ ...value, muted });
    return muted.includes(conversationId);
  },
  async isHidden(conversationId: string) {
    const value = await read();
    return value.hidden.includes(conversationId);
  },
  async hide(conversationId: string) {
    const value = await read();
    if (value.hidden.includes(conversationId)) return;
    await write({ ...value, hidden: [...value.hidden, conversationId] });
  },
  async unhide(conversationId: string) {
    const value = await read();
    if (!value.hidden.includes(conversationId)) return;
    await write({ ...value, hidden: value.hidden.filter((id) => id !== conversationId) });
  },
  async clear() {
    cached = { ...empty };
    await cacheStore.set(KEY, cached);
  },
};
