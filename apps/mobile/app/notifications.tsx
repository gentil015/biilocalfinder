import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Archive, Bell, Check, CheckCheck, Search, Smartphone, Trash2 } from '@/src/components/icons';
import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Switch, View } from 'react-native';
import { Text, TextInput } from '@/src/components/ui/Typography';
import { AppScreenHeader } from '@/src/components/ui/AppScreenHeader';
import { Badge } from '@/src/components/ui/Badges';
import { Button } from '@/src/components/ui/Button';
import { Card, SectionHeader } from '@/src/components/ui/Card';
import { Notice, type NoticeTone } from '@/src/components/ui/Notice';
import { Screen } from '@/src/components/ui/Screen';
import { SegmentedControl } from '@/src/components/ui/SegmentedControl';
import { ListSkeleton } from '@/src/components/ui/Skeleton';
import { EmptyState, ErrorState } from '@/src/components/ui/States';
import { useToast } from '@/src/components/ui/Toast';
import { queryKeys, useNotificationPreferences, useNotificationSettings, useNotifications } from '@/src/hooks/queries';
import { useI18n } from '@/src/i18n';
import { routeForNotification } from '@/src/navigation/notification-routes';
import { notificationsApi } from '@/src/services/api/endpoints/notifications';
import { toApiError } from '@/src/services/api/errors';
import { configureLocalNotifications, registerExpoPushToken } from '@/src/services/notifications/local';
import { useAppStore } from '@/src/stores/app.store';
import { useAuthStore } from '@/src/stores/auth.store';
import { useTheme } from '@/src/theme/ThemeProvider';
import { spacing, typography } from '@/src/theme/metrics';
import type { NotificationItem, NotificationPreference } from '@/src/types/api';
import { formatDate, humanize } from '@/src/utils/format';

type Tab = 'list' | 'preferences';
type Scope = 'all' | 'unread' | 'archived';
type Channel = 'inApp' | 'push' | 'email' | 'sms' | 'whatsapp';

export default function NotificationsScreen() {
  const params = useLocalSearchParams<{ tab?: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const { t } = useI18n();
  const { colors, borderWidth } = useTheme();
  const role = useAuthStore((state) => state.user?.role);
  const activeExperience = useAppStore((state) => state.activeExperience);
  const [tab, setTab] = useState<Tab>(params.tab === 'preferences' ? 'preferences' : 'list');
  const [scope, setScope] = useState<Scope>('all');
  const [category, setCategory] = useState('');
  const [search, setSearch] = useState('');
  const [notice, setNotice] = useState<{ message: string; tone: NoticeTone } | null>(null);
  const notifications = useNotifications({
    ...(scope === 'unread' ? { unreadOnly: true } : {}),
    ...(scope === 'archived' ? { archived: true } : {}),
    ...(category === 'REMINDERS' ? { remindersOnly: true } : category ? { category } : {}),
  });
  const preferences = useNotificationPreferences();
  const settings = useNotificationSettings();

  useEffect(() => {
    setTab(params.tab === 'preferences' ? 'preferences' : 'list');
  }, [params.tab]);

  const invalidate = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.notifications }),
      queryClient.invalidateQueries({ queryKey: queryKeys.preferences }),
      queryClient.invalidateQueries({ queryKey: queryKeys.notificationSettings }),
    ]);
  };

  const markRead = useMutation({
    mutationFn: (id: string) => notificationsApi.markRead(id),
    onSuccess: invalidate,
    onError: (error) => setNotice({ message: toApiError(error).message, tone: 'error' }),
  });
  const markAll = useMutation({
    mutationFn: () => notificationsApi.markAllRead(),
    onSuccess: async () => {
      await invalidate();
      showToast(t('notifications.readAll'), 'success');
    },
    onError: (error) => setNotice({ message: toApiError(error).message, tone: 'error' }),
  });
  const archive = useMutation({
    mutationFn: (id: string) => notificationsApi.archive(id),
    onSuccess: invalidate,
    onError: (error) => setNotice({ message: toApiError(error).message, tone: 'error' }),
  });
  const remove = useMutation({
    mutationFn: (id: string) => notificationsApi.remove(id),
    onSuccess: invalidate,
    onError: (error) => setNotice({ message: toApiError(error).message, tone: 'error' }),
  });
  const updatePreference = useMutation({
    mutationFn: notificationsApi.updatePreference,
    onSuccess: invalidate,
    onError: (error) => setNotice({ message: toApiError(error).message, tone: 'error' }),
  });
  const updateSettings = useMutation({
    mutationFn: notificationsApi.updateSettings,
    onSuccess: invalidate,
    onError: (error) => setNotice({ message: toApiError(error).message, tone: 'error' }),
  });
  const phoneSetup = useMutation({
    mutationFn: async () => {
      const granted = await configureLocalNotifications().catch(() => false);
      if (!granted) return false;
      return registerExpoPushToken().catch(() => false);
    },
    onSuccess: (enabled) => {
      showToast(
        t(enabled ? 'notifications.phoneSetupSuccess' : 'notifications.phoneSetupError'),
        enabled ? 'success' : 'error',
      );
    },
    onError: () => showToast(t('notifications.phoneSetupError'), 'error'),
  });

  const unread = notifications.data?.unreadCount ?? 0;
  const items = useMemo(() => {
    const term = search.trim().toLowerCase();
    const source = notifications.data?.items ?? [];
    return term
      ? source.filter((item) => `${item.title} ${item.body ?? ''}`.toLowerCase().includes(term))
      : source;
  }, [notifications.data?.items, search]);
  const grouped = useMemo(() => {
    const groups: Array<{ label: string; items: NotificationItem[] }> = [];
    items.forEach((item) => {
      const label = formatDate(item.createdAt);
      const last = groups[groups.length - 1];
      if (last?.label === label) last.items.push(item);
      else groups.push({ label, items: [item] });
    });
    return groups;
  }, [items]);

  const open = (item: NotificationItem, route: Href) => {
    if (!item.readAt) markRead.mutate(item.id);
    void notificationsApi.trackClick(item.id).catch(() => undefined);
    router.push(route);
  };

  const togglePreference = (preference: NotificationPreference, channel: Channel) => {
    if (channel === 'sms' && !preference.smsAvailable) return;
    if (channel === 'whatsapp' && !preference.whatsappAvailable) return;
    updatePreference.mutate({ ...preference, [channel]: !preference[channel] });
  };

  return (
    <Screen contentStyle={{ gap: spacing.lg }}>
      <AppScreenHeader
        title={t('notifications.title')}
        eyebrow={unread ? t('messaging.unread', { count: unread }) : t('notifications.inbox')}
        subtitle={t("ui.activity-across-your-marketplace")}
        action={
          unread ? (
            <Button
              label={t('notifications.readAll')}
              size="sm"
              variant="secondary"
              icon={<CheckCheck size={14} color={colors.primaryDark} />}
              loading={markAll.isPending}
              onPress={() => markAll.mutate()}
            />
          ) : undefined
        }
      />
      <SegmentedControl<Tab>
        value={tab}
        onChange={setTab}
        options={[
          { label: t('notifications.inbox'), value: 'list', count: unread || undefined },
          { label: t('notifications.settings'), value: 'preferences' },
        ]}
      />
      <Notice message={notice?.message ?? null} tone={notice?.tone} />

      {tab === 'list' ? (
        <View style={{ gap: spacing.md }}>
          <SegmentedControl<Scope>
            value={scope}
            onChange={setScope}
            options={[
              { label: t('notifications.all'), value: 'all' },
              { label: t('notifications.unread'), value: 'unread' },
              { label: t('notifications.archived'), value: 'archived' },
            ]}
          />
          <View style={[styles.search, { borderColor: colors.border }]}>
            <Search size={16} color={colors.textMuted} />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder={t('notifications.search')}
              placeholderTextColor={colors.textMuted}
              accessibilityLabel={t('notifications.search')}
              style={[typography.small, { color: colors.text, flex: 1 }]}
            />
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.xs }}>
            <SegmentedControl<string>
              value={category}
              onChange={setCategory}
              options={[
                { label: t('notifications.all'), value: '' },
                { label: t('notifications.bookings'), value: 'BOOKINGS' },
                { label: t('notifications.messages'), value: 'MESSAGES' },
                { label: t('notifications.reminders'), value: 'REMINDERS' },
                { label: t('notifications.payments'), value: 'PAYMENTS' },
                { label: t('notifications.account'), value: 'ACCOUNT' },
              ]}
            />
          </ScrollView>
          {notifications.isError ? (
            <ErrorState message={t("ui.notifications-could-not-be-loaded")} onRetry={() => void notifications.refetch()} />
          ) : notifications.isPending ? (
            <ListSkeleton rows={4} />
          ) : grouped.length ? (
            grouped.map((group) => (
              <View key={group.label} style={{ gap: spacing.sm }}>
                <SectionHeader title={group.label} />
                {group.items.map((item) => {
                  const route = routeForNotification(item, role, activeExperience);
                  return (
                    <Card
                      key={item.id}
                      variant={item.readAt ? 'default' : 'elevated'}
                      onPress={route ? () => open(item, route) : undefined}
                      style={[styles.notification, { borderWidth: borderWidth.thin, borderColor: item.readAt ? colors.border : colors.primary }]}
                    >
                      <View style={[styles.icon, { backgroundColor: colors.primarySoft }]}>
                        <Bell size={16} color={colors.primaryDark} />
                      </View>
                      <View style={styles.detail}>
                        <View style={styles.titleRow}>
                          <Text style={[typography.bodyStrong, { color: colors.text, flex: 1 }]} numberOfLines={1}>
                            {item.title}
                          </Text>
                          {!item.readAt ? <Badge label={t("provider.requests.tab.new")} tone="accent" /> : null}
                        </View>
                        {item.body ? <Text style={[typography.small, { color: colors.textMuted }]}>{item.body}</Text> : null}
                        <View style={styles.meta}>
                          <Text style={[typography.caption, { color: colors.textMuted }]}>{formatDate(item.createdAt)}</Text>
                          {route ? (
                            <Text style={[typography.caption, { color: colors.primaryDark }]}>{t("ui.open")}</Text>
                          ) : null}
                        </View>
                        <View style={styles.actions}>
                          {!item.readAt && scope !== 'archived' ? (
                            <Button label={t('notifications.markRead')} size="sm" variant="secondary" icon={<Check size={13} />} onPress={() => markRead.mutate(item.id)} />
                          ) : null}
                          {!item.archivedAt && scope !== 'archived' ? (
                            <Button label={t('notifications.archive')} size="sm" variant="secondary" icon={<Archive size={13} />} onPress={() => archive.mutate(item.id)} />
                          ) : null}
                          <Button label={t('notifications.delete')} size="sm" variant="secondary" icon={<Trash2 size={13} />} onPress={() => remove.mutate(item.id)} />
                        </View>
                      </View>
                    </Card>
                  );
                })}
              </View>
            ))
          ) : (
            <EmptyState icon={<Bell size={28} color={colors.primary} />} title={t('notifications.empty')} message={t("ui.new-activity-will-show-up")} />
          )}
        </View>
      ) : preferences.isError || settings.isError ? (
        <ErrorState message={t('notifications.error')} onRetry={() => void invalidate()} />
      ) : preferences.isPending || settings.isPending ? (
        <ListSkeleton rows={4} />
      ) : (
        <View style={{ gap: spacing.sm }}>
          <Card>
            <SectionHeader title={t('notifications.phoneSetupTitle')} subtitle={t('notifications.phoneSetupBody')} />
            <Button
              label={t('notifications.phoneSetupAction')}
              icon={<Smartphone size={16} color={colors.white} />}
              loading={phoneSetup.isPending}
              onPress={() => phoneSetup.mutate()}
            />
          </Card>
          <Card>
            <SectionHeader title={t('notifications.quietHours')} subtitle={t("ui.non-urgent-channels-are-delayed")} />
            <View style={styles.prefRow}>
              <Text style={[typography.small, { color: colors.textSecondary }]}>{t('notifications.quietHours')}</Text>
              <Switch
                value={settings.data?.quietHoursEnabled}
                onValueChange={(value) => updateSettings.mutate({ quietHoursEnabled: value })}
              />
            </View>
            <TextInput
              value={settings.data?.quietHoursStart}
              onChangeText={(value) => updateSettings.mutate({ quietHoursStart: value })}
              placeholder="22:00"
              accessibilityLabel={t('notifications.quietStart')}
              style={[styles.input, { borderColor: colors.border, color: colors.text }]}
            />
            <TextInput
              value={settings.data?.quietHoursEnd}
              onChangeText={(value) => updateSettings.mutate({ quietHoursEnd: value })}
              placeholder="07:00"
              accessibilityLabel={t('notifications.quietEnd')}
              style={[styles.input, { borderColor: colors.border, color: colors.text }]}
            />
            <TextInput
              value={settings.data?.notificationTimezone}
              onChangeText={(value) => updateSettings.mutate({ notificationTimezone: value })}
              accessibilityLabel={t('notifications.timezone')}
              style={[styles.input, { borderColor: colors.border, color: colors.text }]}
            />
          </Card>
          <SectionHeader title={t("ui.delivery-channels")} subtitle={t("ui.choose-how-you-hear-about")} />
          {preferences.data?.map((preference) => (
            <Card key={preference.category}>
              <Text style={[typography.bodyStrong, { color: colors.text }]}>
                {preference.label ?? humanize(preference.category)}
              </Text>
              {preference.description ? (
                <Text style={[typography.caption, { color: colors.textMuted }]}>{preference.description}</Text>
              ) : null}
              {(['inApp', 'push', 'email', 'sms', 'whatsapp'] as Channel[]).map((channel) => {
                const unavailable =
                  (channel === 'sms' && !preference.smsAvailable) ||
                  (channel === 'whatsapp' && !preference.whatsappAvailable);
                return (
                  <View key={channel} style={styles.prefRow}>
                    <Text style={[typography.small, { color: colors.textSecondary }]}>
                      {channel === 'sms' ? t('notifications.sms') : channel === 'whatsapp' ? t('notifications.whatsapp') : humanize(channel)}
                      {unavailable ? ` · ${t('notifications.unavailable')}` : ''}
                    </Text>
                    <Switch
                      value={Boolean(preference[channel])}
                      disabled={unavailable || updatePreference.isPending}
                      onValueChange={() => togglePreference(preference, channel)}
                    />
                  </View>
                );
              })}
            </Card>
          ))}
          {!preferences.data?.length ? (
            <EmptyState title={t("ui.no-preferences-yet")} message={t("ui.notification-channels-will-appear-once")} />
          ) : null}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  notification: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  icon: { width: 36, height: 36, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  detail: { flex: 1, gap: 4 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  actions: { flexDirection: 'row', gap: 6, flexWrap: 'wrap', marginTop: 4 },
  prefRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 6 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 10, paddingHorizontal: 10, height: 42 },
  input: { borderWidth: 1, borderRadius: 10, height: 40, paddingHorizontal: 10, marginTop: 6 },
});
