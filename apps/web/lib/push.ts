import { notificationsApi } from '@/lib/api';

/** Alerts from this website that arrive while it is closed. */

function keyBytes(key: string) {
  const padded = (key + '='.repeat((4 - (key.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from([...window.atob(padded)].map((char) => char.charCodeAt(0)));
}

export const alertsSupported = () =>
  typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

async function currentSubscription() {
  const registration = await navigator.serviceWorker.getRegistration();
  return (await registration?.pushManager.getSubscription()) ?? null;
}

async function save(subscription: PushSubscription) {
  const { endpoint, keys } = subscription.toJSON();
  await notificationsApi.registerPush({ endpoint: endpoint!, p256dh: keys!.p256dh!, auth: keys!.auth!, userAgent: navigator.userAgent });
}

export type AlertsState = 'on' | 'off' | 'blocked' | 'unavailable';

/** "unavailable" also covers a server that cannot send alerts yet. */
export async function alertsState(): Promise<AlertsState> {
  if (!alertsSupported()) return 'unavailable';
  if (Notification.permission === 'denied') return 'blocked';
  if (await currentSubscription()) return 'on';
  const { publicKey } = await notificationsApi.getPushPublicKey();
  return publicKey ? 'off' : 'unavailable';
}

/** Asks the browser's own question. Call it from a tap, or browsers refuse. */
export async function turnOnAlerts(): Promise<AlertsState> {
  if ((await Notification.requestPermission()) !== 'granted') return Notification.permission === 'denied' ? 'blocked' : 'off';
  const { publicKey } = await notificationsApi.getPushPublicKey();
  if (!publicKey) return 'unavailable';
  await navigator.serviceWorker.register('/service-worker.js');
  const registration = await navigator.serviceWorker.ready;
  const subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(publicKey) });
  await save(subscription);
  return 'on';
}

export async function turnOffAlerts(): Promise<void> {
  const subscription = await currentSubscription();
  if (!subscription) return;
  await notificationsApi.removePush(subscription.endpoint);
  await subscription.unsubscribe();
}

/** After signing in: this browser now belongs to this person. */
export async function claimAlerts(): Promise<void> {
  if (!alertsSupported() || Notification.permission !== 'granted') return;
  const subscription = await currentSubscription();
  if (subscription) await save(subscription);
}

/** Before signing out. The browser stays ready, but gets nobody's messages. */
export async function forgetAlerts(): Promise<void> {
  if (!alertsSupported()) return;
  const subscription = await currentSubscription().catch(() => null);
  if (subscription) await notificationsApi.removePush(subscription.endpoint).catch(() => undefined);
  await showUnreadOnIcon(0);
}

/** The number on the icon of the installed website. */
export async function showUnreadOnIcon(count: number): Promise<void> {
  const badge = navigator as Navigator & { setAppBadge?: (count: number) => Promise<void> };
  await badge.setAppBadge?.(count).catch(() => undefined);
}
