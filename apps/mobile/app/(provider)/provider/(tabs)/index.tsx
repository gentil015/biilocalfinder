import { useRouter } from 'expo-router';
import { AlertsCard } from '@/src/components/domain/AlertsCard';
import type { ReactNode } from 'react';
import { Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import {
  BarChart3,
  Bell,
  CalendarCheck,
  CheckCircle2,
  ChevronRight,
  Clock3,
  CreditCard,
  Images,
  MapPin,
  MessageCircle,
  ShieldCheck,
  Wrench,
} from '@/src/components/icons';
import { HeroStat, HeroStats, PageHero } from '@/src/components/layout/PageHero';
import { PlanNudge } from '@/src/components/domain/PlanReasons';
import { useProviderWeek, WeekCard } from '@/src/components/domain/WeekCard';
import { RegularList } from '@/src/components/domain/RegularBooking';
import { TradeTile } from '@/src/components/domain/TradeTile';
import { Card, SectionHeader } from '@/src/components/ui/Card';
import { MenuRow } from '@/src/components/ui/MenuRow';
import { Notice } from '@/src/components/ui/Notice';
import { IconButton } from '@/src/components/ui/IconButton';
import { Screen } from '@/src/components/ui/Screen';
import { ListSkeleton } from '@/src/components/ui/Skeleton';
import { Text } from '@/src/components/ui/Typography';
import { useBookings, useConversations, useIncomingRequests, useLicences, useOfferings, useProviderProfile, useNotifications } from '@/src/hooks/queries';
import { useI18n } from '@/src/i18n';
import { useAuthStore } from '@/src/stores/auth.store';
import { needsNow } from '@/src/utils/now';
import { useTheme } from '@/src/theme/ThemeProvider';
import { borderWidth, spacing, typography } from '@/src/theme/metrics';
import { formatBusinessName, formatServiceTitle } from '@/src/utils/format';
import { requestStage } from '@/src/utils/request-stage';

const ACTIVE_BOOKING = ['ACCEPTED', 'CONFIRMED', 'IN_PROGRESS'];
const SHOWN = 3;

interface Todo {
  id: string;
  title: string;
  detail: string;
  action: string;
  onPress: () => void;
}

/**
 * The provider's home answers one question: what needs me now? Statistics,
 * plan and profile are one tap away underneath.
 */
export default function ProviderHomeScreen() {
  const router = useRouter();
  const { t, date } = useI18n();
  const { colors } = useTheme();
  const user = useAuthStore((state) => state.user);
  const requests = useIncomingRequests();
  const conversations = useConversations();
  const bookings = useBookings(true);
  const offerings = useOfferings();
  const licences = useLicences();
  const profile = useProviderProfile();
  const notifications = useNotifications();
  const week = useProviderWeek();
  const lists = [requests, conversations, bookings];

  const day = (value?: string | null) => (value ? date(value, { day: 'numeric', month: 'short' }) : null);
  const line = (...parts: (string | null | undefined)[]) => parts.filter(Boolean).join(' · ');

  const newRequests: Todo[] = (requests.data ?? [])
    .filter((request) => requestStage(request) === 'new')
    .map((request) => ({
      id: request.id,
      title: formatServiceTitle(request.title),
      detail: line(needsNow(request) ? t('core.needsNow') : null, request.client?.firstName, request.locationNote ?? request.location?.city, day(request.preferredDate)),
      action: t('core.sendPrice'),
      onPress: () => router.push({ pathname: '/provider/request/[id]', params: { id: request.id } }),
    }));

  const unread: Todo[] = (conversations.data ?? [])
    .filter((conversation) => (conversation.unreadCount ?? 0) > 0)
    .map((conversation) => {
      const client = conversation.participants?.find((participant) => participant.role === 'CLIENT');
      return {
        id: conversation.id,
        title: `${client?.firstName ?? ''} ${client?.lastName ?? ''}`.trim() || t('core.message'),
        detail: conversation.lastMessage?.body || conversation.serviceRequest?.title || '',
        action: t('core.reply'),
        onPress: () => router.push({ pathname: '/messages/[id]', params: { id: conversation.id } }),
      };
    });

  const jobs: Todo[] = (bookings.data ?? [])
    .filter((booking) => ACTIVE_BOOKING.includes(booking.status))
    .map((booking) => ({
      id: booking.id,
      title: formatServiceTitle(booking.request?.title ?? ''),
      detail: line(booking.client?.firstName, day(booking.scheduledAt)),
      action: t(booking.status === 'ACCEPTED' ? 'core.confirm' : booking.status === 'CONFIRMED' ? 'core.start' : 'core.finish'),
      onPress: () => router.push({ pathname: '/booking/[id]', params: { id: booking.id } }),
    }));

  const waiting = newRequests.length + unread.length;
  const loading = lists.some((list) => list.isLoading);
  const failed = lists.some((list) => list.isError);

  // The few things without which clients cannot find or trust a provider.
  const permit = licences.data?.find((licence) => licence.canSend && licence.status !== 'WAITING');
  const missing = [
    permit && { key: 'permit', label: t('core.permitSend'), route: '/provider/permit' as const, icon: ShieldCheck },
    offerings.data?.length === 0 && { key: 'service', label: t('core.addService'), route: '/provider/services' as const, icon: Wrench },
    profile.data && !(profile.data.portfolios?.length) && { key: 'photos', label: t('core.addPhotos'), route: '/provider/portfolio' as const, icon: Images },
    profile.data && profile.data.verificationStatus !== 'VERIFIED' && { key: 'verify', label: t('core.getVerified'), route: '/verification' as const, icon: ShieldCheck },
  ].filter((item) => item !== false && item !== undefined);

  return (
    <Screen
      padded={false}
      contentStyle={styles.screen}
      refreshControl={
        <RefreshControl
          refreshing={lists.some((list) => list.isRefetching)}
          onRefresh={() => void Promise.all([...lists, offerings, profile, licences, week].map((list) => list.refetch()))}
          tintColor={colors.text}
        />
      }
    >
      <PageHero
        title={user?.firstName ? `${t('core.hello')}, ${user.firstName}` : t('core.hello')}
        subtitle={waiting > 0 ? t('core.waiting') : undefined}
        eyebrow={profile.data?.businessName ? formatBusinessName(profile.data.businessName) : undefined}
        action={<IconButton icon={<Bell size={20} />} label={t('core.notifications')} badgeCount={notifications.data?.unreadCount} onPress={() => router.push('/notifications')} />}
      >
        <HeroStats>
          <HeroStat value={newRequests.length} label={t('core.newRequests')} />
          <HeroStat value={unread.length} label={t('core.unread')} />
          <HeroStat value={jobs.length} label={t('core.yourJobs')} />
        </HeroStats>
      </PageHero>

      <View style={styles.body}>
      <AlertsCard provider />
      {failed ? <Notice message={t('core.loadError')} tone="error" /> : null}
      {loading ? <ListSkeleton rows={3} /> : null}
      {!loading && !failed && waiting === 0 ? (
        <Card variant="muted" style={styles.row}>
          <CheckCircle2 size={20} color={colors.success} />
          <Text style={[typography.small, styles.fill, { color: colors.textSecondary }]}>{t('core.noNew')}</Text>
        </Card>
      ) : null}

      <TodoList title={t('core.newRequests')} items={newRequests} />
      <TodoList title={t('core.unread')} items={unread} icon={<MessageCircle size={20} color={colors.primaryDark} />} />
      <TodoList title={t('core.yourJobs')} items={jobs} icon={<CalendarCheck size={20} color={colors.primaryDark} />} />

      <RegularList side="PROVIDER" />

      <WeekCard />

      {missing.length > 0 ? (
        <View>
          <SectionHeader title={t('core.finishProfile')} />
          <Card style={styles.list}>
            {missing.map(({ key, label, route, icon: Icon }) => (
              <MenuRow key={key} icon={<Icon size={20} color={colors.primaryDark} />} label={label} onPress={() => router.push(route)} />
            ))}
          </Card>
        </View>
      ) : null}

      <Card style={styles.list}>
        <MenuRow icon={<Clock3 size={20} color={colors.textMuted} />} label={t('core.workingHours')} onPress={() => router.push('/availability')} />
        <MenuRow icon={<MapPin size={20} color={colors.textMuted} />} label={t('core.whereIWork')} onPress={() => router.push('/provider/service-areas')} />
        <MenuRow icon={<BarChart3 size={20} color={colors.textMuted} />} label={t('core.results')} onPress={() => router.push('/provider/insights')} />
        <MenuRow icon={<CreditCard size={20} color={colors.textMuted} />} label={t('core.planBilling')} onPress={() => router.push('/provider/subscription')} />
      </Card>

      <PlanNudge />
      </View>
    </Screen>
  );
}

function TodoList({ title, items, icon }: { title: string; items: Todo[]; icon?: ReactNode }) {
  const { colors } = useTheme();
  if (items.length === 0) return null;
  return (
    <View>
      <SectionHeader title={`${title} (${items.length})`} />
      <Card style={styles.list}>
        {items.slice(0, SHOWN).map((item, index) => (
          <Pressable
            key={item.id}
            accessibilityRole="button"
            accessibilityLabel={`${item.title}. ${item.action}`}
            onPress={item.onPress}
            style={({ pressed }) => [
              styles.todo,
              index > 0 && { borderTopColor: colors.border, borderTopWidth: borderWidth.thin },
              pressed && styles.pressed,
            ]}
          >
            {icon ? (
              <View style={[styles.icon, { backgroundColor: colors.primarySoft }]}>{icon}</View>
            ) : (
              <TradeTile of={[item.title]} size={48} />
            )}
            <View style={styles.fill}>
              <Text style={[typography.bodyStrong, { color: colors.text }]} numberOfLines={1}>{item.title}</Text>
              {item.detail ? <Text style={[typography.small, { color: colors.textMuted }]} numberOfLines={1}>{item.detail}</Text> : null}
              <Text style={[typography.small, { color: colors.primary, fontWeight: '700' }]}>{item.action}</Text>
            </View>
            <ChevronRight size={18} color={colors.textMuted} />
          </Pressable>
        ))}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { paddingBottom: spacing.xl },
  body: { padding: spacing.lg, paddingTop: spacing.xl, gap: spacing.xl },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  fill: { flex: 1, minWidth: 0 },
  list: { padding: 0, gap: 0, overflow: 'hidden' },
  todo: { minHeight: 76, flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
  icon: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.85 },
});
