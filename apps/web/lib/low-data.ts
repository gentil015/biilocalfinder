import { useSyncExternalStore } from 'react';

/**
 * "Use less data": smaller photos, no background pictures, and pages load only
 * when they are opened. The photos are handled in public/service-worker.js,
 * because the browser asks for them before this code runs.
 */
const KEY = 'bii-low-data';
const CHANGED = 'bii-low-data';

type Connection = { saveData?: boolean; effectiveType?: string };

/** The person's own choice; without one, what the phone asks for. */
export function isLowData(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const chosen = window.localStorage.getItem(KEY);
    if (chosen) return chosen === '1';
  } catch {
    // Storage can be closed in private windows.
  }
  const connection = (navigator as Navigator & { connection?: Connection }).connection;
  return Boolean(connection?.saveData) || /2g/.test(connection?.effectiveType ?? '');
}

export async function setLowData(on: boolean): Promise<void> {
  try {
    window.localStorage.setItem(KEY, on ? '1' : '0');
  } catch {
    // It still counts for the photos, below.
  }
  window.dispatchEvent(new Event(CHANGED));
  await tellWorker();
}

/** The service worker cannot read the choice itself. */
export async function tellWorker(): Promise<void> {
  if (!('caches' in window) || !('serviceWorker' in navigator)) return;
  const cache = await caches.open('bii-settings');
  await cache.put('/low-data', new Response(isLowData() ? '1' : '0'));
  navigator.serviceWorker.controller?.postMessage('low-data-changed');
}

function subscribe(update: () => void) {
  window.addEventListener(CHANGED, update);
  window.addEventListener('storage', update);
  return () => {
    window.removeEventListener(CHANGED, update);
    window.removeEventListener('storage', update);
  };
}

export const useLowData = () => useSyncExternalStore(subscribe, isLowData, () => false);
