import { useEffect, useRef, useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Stack, usePathname, useRouter } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import type { NotificationResponse } from 'expo-notifications/build/Notifications.types';
import { AppErrorBoundary } from '@/src/components/layout/AppErrorBoundary';
import { ToastProvider } from '@/src/components/ui/Toast';
import { useReducedMotion } from '@/src/hooks/useReducedMotion';
import { queryKeys } from '@/src/hooks/queries';
import { messagingPreferences } from '@/src/features/messaging/local-preferences';
import { clearQueryCache, setActiveQueryClient, setUnauthorizedHandler } from '@/src/services/api/client';
import { pressedUrl } from '@/src/services/notifications/actions';
import { routeForNotification } from '@/src/navigation/notification-routes';
import { notificationsApi } from '@/src/services/api/endpoints/notifications';
import {
  bindNotificationEvents,
  alertsStatus,
  prepareNotifications,
  registerExpoPushToken,
  subscribeToNotificationResponses,
  unregisterExpoPushToken,
} from '@/src/services/notifications/local';
import { faultPage, watchFaults } from '@/src/services/faults';
import { cacheStore } from '@/src/services/storage/token-store';
import { disconnectSocket } from '@/src/services/socket';
import { useAppStore } from '@/src/stores/app.store';
import { I18nProvider, useI18n } from '@/src/i18n';
import { useAuthStore } from '@/src/stores/auth.store';
import { ThemeProvider, useTheme } from '@/src/theme/ThemeProvider';

watchFaults();

export default function RootLayout() {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { retry: 1, staleTime: 30_000, refetchOnWindowFocus: false },
          mutations: { retry: 0 },
        },
      }),
  );
  const bootstrap = useAuthStore((state) => state.bootstrap);
  const authStatus = useAuthStore((state) => state.status);
  const role = useAuthStore((state) => state.user?.role);
  const activeExperience = useAppStore((state) => state.activeExperience);
  const router = useRouter();
  const pathname = usePathname();
  const pathnameRef = useRef(pathname);
  const lastNotificationResponse = useSafeNotificationResponse();
  const handledNotificationId = useRef<string | null>(null);

  useEffect(() => {
    setActiveQueryClient(queryClient);
    setUnauthorizedHandler(async () => {
      clearQueryCache();
      await unregisterExpoPushToken();
      await cacheStore.clearSessionData();
      await messagingPreferences.clear();
      useAuthStore.getState().reset();
    });
    void (async () => {
      await useAppStore.getState().hydrate();
      await bootstrap();
    })();
  }, [bootstrap, queryClient]);

  useEffect(() => {
    pathnameRef.current = pathname;
    faultPage(pathname);
  }, [pathname]);

  useEffect(() => {
    if (authStatus !== 'authenticated') {
      disconnectSocket();
      return;
    }
    let cancelled = false;
    let dispose: (() => void) | undefined;
    void bindNotificationEvents((data) => {
      void Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.notifications }),
        queryClient.invalidateQueries({ queryKey: queryKeys.preferences }),
        queryClient.invalidateQueries({ queryKey: queryKeys.notificationSettings }),
      ]);
      const conversationId = typeof data.conversationId === 'string' ? data.conversationId : null;
      return !(conversationId && pathnameRef.current.startsWith(`/messages/${conversationId}`));
    })
      .then((cleanup) => {
        if (cancelled) cleanup();
        else dispose = cleanup;
      })
      .catch(() => undefined);
    void (async () => {
      // Someone who said yes before; everyone else sees our own card first.
      if ((await alertsStatus()) === 'on' && !cancelled) await registerExpoPushToken();
    })().catch(() => undefined);
    return () => {
      cancelled = true;
      dispose?.();
    };
  }, [authStatus, queryClient]);

  useEffect(() => {
    const response = lastNotificationResponse;
    if (
      (authStatus !== 'authenticated' && authStatus !== 'anonymous') ||
      !response ||
      handledNotificationId.current === response.notification.request.identifier
    ) {
      return;
    }
    const data = (response.notification.request.content.data ?? {}) as Record<string, unknown>;
    const url = pressedUrl(response.actionIdentifier, data);
    if (authStatus === 'anonymous') {
      handledNotificationId.current = response.notification.request.identifier;
      const actionUrl = url ?? '/notifications';
      let redirect = '/notifications';
      try {
        redirect = actionUrl.startsWith('/') ? actionUrl : new URL(actionUrl).pathname;
      } catch {}
      router.push({ pathname: '/(auth)/login', params: { redirect } });
      return;
    }
    const route = routeForNotification(
      { data, url },
      role,
      activeExperience,
    );
    if (!route) return;
    handledNotificationId.current = response.notification.request.identifier;
    if (typeof data.notificationId === 'string') {
      void notificationsApi.markRead(data.notificationId).catch(() => undefined);
      void notificationsApi.trackClick(data.notificationId).catch(() => undefined);
    }
    router.push(route);
  }, [activeExperience, authStatus, lastNotificationResponse, role, router]);

  return (
    <ThemeProvider>
      <I18nProvider>
        <AppErrorBoundary>
          <ToastProvider>
            <QueryClientProvider client={queryClient}>
              <ThemedStack />
            </QueryClientProvider>
          </ToastProvider>
        </AppErrorBoundary>
      </I18nProvider>
    </ThemeProvider>
  );
}

function useSafeNotificationResponse() {
  const [response, setResponse] = useState<NotificationResponse | null>(null);

  useEffect(() => {
    let cancelled = false;
    let dispose: (() => void) | undefined;
    void subscribeToNotificationResponses((next) => {
      if (!cancelled) setResponse(next);
    })
      .then((cleanup) => {
        if (cancelled) cleanup();
        else dispose = cleanup;
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
      dispose?.();
    };
  }, []);

  return response;
}

function ThemedStack() {
  const { locale } = useI18n();
  useEffect(() => {
    void prepareNotifications(locale);
  }, [locale]);
  const { colors, mode } = useTheme();
  const reducedMotion = useReducedMotion();
  return (
    <>
      <StatusBar style={mode === 'dark' ? 'light' : 'dark'} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
          animation: reducedMotion ? 'none' : 'fade',
        }}
      />
    </>
  );
}
