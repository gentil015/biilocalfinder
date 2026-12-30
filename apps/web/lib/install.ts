import { useSyncExternalStore } from 'react';

/** Putting the website on the home screen of a phone or computer. */
export interface InstallEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

// Kept by the small script in app/layout.tsx: browsers offer this once, often
// before the rest of the page has loaded.
type InstallWindow = Window & { biiInstall?: InstallEvent | null };
const CHANGED = 'bii-install';

export const installEvent = () => (window as InstallWindow).biiInstall ?? null;

export function forgetInstallEvent() {
  (window as InstallWindow).biiInstall = null;
  window.dispatchEvent(new Event(CHANGED));
}

export const isInstalled = () =>
  window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;

/** iPhones have no install question; people do it in the Share menu. */
export const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export type InstallState = 'installed' | 'ready' | 'ios' | 'no';
const state = (): InstallState => (isInstalled() ? 'installed' : installEvent() ? 'ready' : isIos() ? 'ios' : 'no');

export function onInstallChange(update: () => void) {
  window.addEventListener(CHANGED, update);
  window.addEventListener('appinstalled', update);
  return () => {
    window.removeEventListener(CHANGED, update);
    window.removeEventListener('appinstalled', update);
  };
}

export const useInstallState = () => useSyncExternalStore(onInstallChange, state, () => 'no' as InstallState);

/** Opens the window with the button or the iPhone steps; see pwa-install-prompt.tsx. */
export const askToInstall = () => window.dispatchEvent(new Event('bii-ask-install'));
export const onAskToInstall = (open: () => void) => {
  window.addEventListener('bii-ask-install', open);
  return () => window.removeEventListener('bii-ask-install', open);
};
