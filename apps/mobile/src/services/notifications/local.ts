import { getExpoPushTokenAsync } from 'expo-notifications';
import { requestPermissionsAsync } from 'expo-notifications/build/NotificationPermissions';
import { setNotificationHandler } from 'expo-notifications/build/NotificationsHandler';
import { scheduleNotificationAsync } from 'expo-notifications/build/scheduleNotificationAsync';
import { Platform } from 'react-native';
import { notificationsApi } from '@/src/services/api/endpoints/notifications';
import { connectSocket, getSocket } from '@/src/services/socket';

setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export async function configureLocalNotifications(): Promise<boolean> {
  const permission = await requestPermissionsAsync();
  return permission.granted;
}

export async function showLocalNotification(
  title: string,
  body?: string | null,
  data?: Record<string, unknown>,
): Promise<void> {
  await scheduleNotificationAsync({
    content: { title, body: body ?? undefined, data: data ?? undefined },
    trigger: null,
  });
}

export async function unregisterExpoPushToken(): Promise<void> {
  if (Platform.OS === 'web') return;
  const token = await getExpoPushTokenAsync().catch(() => null);
  if (token?.data) await notificationsApi.removeExpoPush(token.data).catch(() => undefined);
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
