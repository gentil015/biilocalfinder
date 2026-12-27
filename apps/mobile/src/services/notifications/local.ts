import type { NotificationResponse } from 'expo-notifications/build/Notifications.types';
import { NativeModules, Platform } from 'react-native';
import { notificationsApi } from '@/src/services/api/endpoints/notifications';
import type { AppLocale } from '@/src/i18n/messages';
import { buttonSets, phoneChannels } from './actions';
import { connectSocket, getSocket } from '@/src/services/socket';

type NotificationsModule = typeof import('expo-notifications');
type EmitterModule = typeof import('expo-notifications/build/NotificationsEmitter');

let cachedNotifications: NotificationsModule | null | undefined;
let cachedEmitter: EmitterModule | null | undefined;

function hasNativeNotifications() {
  if (Platform.OS === 'web') return false;
  const modules = NativeModules as Record<string, unknown>;
  return Boolean(modules.ExpoApplication || modules.ExpoNotificationsEmitter || modules.EXNotifications);
}

function getNotificationsModule(): NotificationsModule | null {
  if (cachedNotifications !== undefined) return cachedNotifications;
  if (!hasNativeNotifications()) {
    cachedNotifications = null;
    return null;
  }
  try {
    cachedNotifications = require('expo-notifications') as NotificationsModule;
    return cachedNotifications;
  } catch {
    cachedNotifications = null;
    return null;
  }
}

function getEmitterModule(): EmitterModule | null {
  if (cachedEmitter !== undefined) return cachedEmitter;
  if (!hasNativeNotifications()) {
    cachedEmitter = null;
    return null;
  }
  try {
    cachedEmitter = require('expo-notifications/build/NotificationsEmitter') as EmitterModule;
    return cachedEmitter;
  } catch {
    cachedEmitter = null;
    return null;
  }
}

/** True once this phone gets alerts from the server, so the app shows no second one. */
let receivesPush = false;

/** Channels, buttons and how an alert shows while the app is open. Asks nothing. */
export async function prepareNotifications(locale: AppLocale): Promise<void> {
  const notifications = getNotificationsModule();
  if (!notifications) return;
  try {
    notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldPlaySound: false,
        shouldSetBadge: true,
        shouldShowBanner: true,
        shouldShowList: true,
      }),
    });
    if (Platform.OS === 'android') {
      await Promise.all(
        phoneChannels(locale).map(({ id, name, important }) =>
          notifications.setNotificationChannelAsync(id, {
            name,
            importance: important ? notifications.AndroidImportance.HIGH : notifications.AndroidImportance.DEFAULT,
            lightColor: '#F0A81C',
            ...(important ? { vibrationPattern: [0, 120, 60, 120] } : {}),
          }),
        ),
      );
    }
    await Promise.all(
      buttonSets(locale).map(({ name, buttons }) =>
        notifications.setNotificationCategoryAsync(
          name,
          buttons.map(({ id, label }) => ({ identifier: id, buttonTitle: label, options: { opensAppToForeground: true } })),
        ),
      ),
    );
  } catch {
    return;
  }
}

export type AlertsStatus = 'on' | 'ask' | 'blocked' | 'unavailable';

export async function alertsStatus(): Promise<AlertsStatus> {
  const notifications = getNotificationsModule();
  if (!notifications) return 'unavailable';
  try {
    const permission = await notifications.getPermissionsAsync();
    return permission.granted ? 'on' : permission.canAskAgain ? 'ask' : 'blocked';
  } catch {
    return 'unavailable';
  }
}

/** The phone's own question. Call it when the reader has just said yes to ours. */
export async function askForAlerts(): Promise<boolean> {
  const notifications = getNotificationsModule();
  if (!notifications) return false;
  try {
    return (await notifications.requestPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

export async function setUnreadOnIcon(count: number): Promise<void> {
  await getNotificationsModule()?.setBadgeCountAsync(count).catch(() => false);
}

export async function showLocalNotification(
  title: string,
  body?: string | null,
  data?: Record<string, unknown>,
): Promise<void> {
  const notifications = getNotificationsModule();
  if (!notifications) return;
  try {
    await notifications.scheduleNotificationAsync({
      content: { title, body: body ?? undefined, data: data ?? undefined },
      trigger: null,
    });
  } catch {
    return;
  }
}

export async function registerExpoPushToken(): Promise<boolean> {
  const notifications = getNotificationsModule();
  if (!notifications) return false;
  try {
    const token = await notifications.getExpoPushTokenAsync();
    if (!token.data) return false;
    await notificationsApi.registerExpoPush(token.data, Platform.OS);
    receivesPush = true;
    return true;
  } catch {
    return false;
  }
}

export async function unregisterExpoPushToken(): Promise<void> {
  receivesPush = false;
  const notifications = getNotificationsModule();
  if (!notifications) return;
  try {
    const token = await notifications.getExpoPushTokenAsync().catch(() => null);
    if (token?.data) await notificationsApi.removeExpoPush(token.data).catch(() => undefined);
  } catch {
    return;
  }
}

export async function subscribeToNotificationResponses(
  listener: (response: NotificationResponse) => void,
): Promise<() => void> {
  const emitter = getEmitterModule();
  if (!emitter) return () => undefined;
  try {
    const last = emitter.getLastNotificationResponse?.();
    if (last) listener(last);
    const subscription = emitter.addNotificationResponseReceivedListener(listener);
    return () => subscription.remove();
  } catch {
    return () => undefined;
  }
}

export async function bindNotificationEvents(
  shouldShow?: (data: Record<string, unknown>) => boolean,
): Promise<() => void> {
  const socket = await connectSocket();
  if (!socket) return () => undefined;
  const handler = (notification: { title?: string; body?: string; data?: Record<string, unknown> }) => {
    const data = notification.data ?? {};
    if (shouldShow && !shouldShow(data)) return;
    if (receivesPush) return;
    void showLocalNotification(notification.title ?? 'New activity', notification.body, data);
  };
  socket.on('notification:new', handler);
  return () => {
    getSocket()?.off('notification:new', handler);
  };
}
