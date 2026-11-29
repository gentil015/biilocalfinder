import type { NotificationResponse } from 'expo-notifications/build/Notifications.types';
import { NativeModules, Platform } from 'react-native';
import { notificationsApi } from '@/src/services/api/endpoints/notifications';
import { connectSocket, getSocket } from '@/src/services/socket';

export const DEFAULT_NOTIFICATION_ACTION_IDENTIFIER = 'expo.modules.notifications.actions.DEFAULT';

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

export async function configureLocalNotifications(): Promise<boolean> {
  const notifications = getNotificationsModule();
  if (!notifications) return false;
  try {
    notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowAlert: true,
        shouldPlaySound: false,
        shouldSetBadge: false,
        shouldShowBanner: true,
        shouldShowList: true,
      }),
    });
    const permission = await notifications.requestPermissionsAsync();
    return permission.granted;
  } catch {
    return false;
  }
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
    return true;
  } catch {
    return false;
  }
}

export async function unregisterExpoPushToken(): Promise<void> {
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
    void showLocalNotification(notification.title ?? 'New activity', notification.body, data);
  };
  socket.on('notification:new', handler);
  return () => {
    getSocket()?.off('notification:new', handler);
  };
}
