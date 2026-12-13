import { CalendarDays, ChevronRight, CircleCheck, Clock3, CreditCard, Plus, ShieldCheck, Sparkles } from '@/src/components/icons';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Image, Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { Text } from '@/src/components/ui/Typography';
import { Avatar, Badge } from '@/src/components/ui/Badges';
import { MarketplaceRequestCard } from '@/src/components/marketplace/MarketplaceRequestCard';
import { Card, SectionHeader } from '@/src/components/ui/Card';
import { ListSkeleton } from '@/src/components/ui/Skeleton';
import { Screen } from '@/src/components/ui/Screen';
import { SegmentedControl } from '@/src/components/ui/SegmentedControl';
import { EmptyState, ErrorState } from '@/src/components/ui/States';
import { useMoneyLabel } from '@/src/components/domain/Pricing';
import { MARKETPLACE_HERO_IMAGE } from '@/src/constants/marketplace';
import { useBookings, useMyRequests } from '@/src/hooks/queries';
import { useI18n, type TranslationKey } from '@/src/i18n';
import { BOOKING_JOURNEY_STEPS, bookingJourneyStep } from '@/src/utils/booking-journey';
import { useTheme } from '@/src/theme/ThemeProvider';
import { radius, spacing, typography } from '@/src/theme/metrics';
import type { BookingItem } from '@/src/types/api';
import { formatBusinessName, formatDate, formatDisplayName, formatServiceTitle } from '@/src/utils/format';

const NEEDS_ACTION_REQUEST = new Set(['QUOTED', 'NEGOTIATING']);
const ACTIVE_REQUEST = new Set(['OPEN', 'QUOTED', 'NEGOTIATING', 'ACCEPTED', 'BOOKED']);
const WAITING_BOOKING = new Set(['ACCEPTED']);
const ACTIVE_BOOKING = new Set(['REQUESTED', 'QUOTED', 'NEGOTIATING', 'ACCEPTED', 'CONFIRMED', 'IN_PROGRESS']);

const bookingStatusKeys: Record<string, TranslationKey> = {
  REQUESTED: 'booking.statusPending',
  QUOTED: 'booking.statusPending',
  NEGOTIATING: 'booking.statusPending',
  ACCEPTED: 'booking.statusAccepted',
  CONFIRMED: 'booking.statusConfirmed',
  IN_PROGRESS: 'booking.statusInProgress',
  COMPLETED: 'booking.statusCompleted',
  CANCELLED: 'booking.statusCancelled',
  DISPUTED: 'booking.statusDisputed',
  EXPIRED: 'booking.statusExpired',
};

type BadgeTone = 'neutral' | 'success' | 'warning' | 'danger' | 'accent';

function bookingStatusKey(status: string): TranslationKey {
  return bookingStatusKeys[status] ?? 'booking.statusPending';
}

function bookingTone(status: string): BadgeTone {
  if (status === 'COMPLETED') return 'success';
  if (status === 'CANCELLED') return 'danger';
  if (status === 'CONFIRMED' || status === 'IN_PROGRESS') return 'accent';
  return 'warning';
}

function bookingAdviceKeys(status: string): { title: TranslationKey; detail: TranslationKey } {
  switch (status) {
    case 'ACCEPTED':
      return { title: 'booking.guideAcceptedTitle', detail: 'booking.guideAcceptedBody' };
    case 'CONFIRMED':
      return { title: 'booking.guideConfirmedTitle', detail: 'booking.guideConfirmedBody' };
    case 'IN_PROGRESS':
      return { title: 'booking.guideInProgressTitle', detail: 'booking.guideInProgressBody' };
    case 'COMPLETED':
      return { title: 'booking.guideCompletedTitle', detail: 'booking.guideCompletedBody' };
    case 'CANCELLED':
      return { title: 'booking.guideCancelledTitle', detail: 'booking.guideCancelledBody' };
    default:
      return { title: 'booking.guideDefaultTitle', detail: 'booking.guideDefaultBody' };
  }
}

function HeroStat({ value, label }: { value: number; label: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.heroStat}>
      <Text style={[typography.h2, { color: colors.white }]}>{value}</Text>
      <Text style={[typography.caption, styles.heroStatLabel]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

function CustomerBookingCard({ booking, onPress }: { booking: BookingItem; onPress: () => void }) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const money = useMoneyLabel();
  const status = booking.status;
  const step = bookingJourneyStep(status);
  const advice = bookingAdviceKeys(status);
  const counterpart = booking.provider?.businessName
    ? formatBusinessName(booking.provider.businessName)
    : formatDisplayName(booking.client?.firstName ?? t('customer.requests.professionalFallback'));
  const bookingTitle = formatServiceTitle(booking.request?.title ?? t('booking.fallbackTitle'));
  return (
    <Card
      onPress={onPress}
      variant="elevated"
      style={styles.bookingCard}
      accessibilityLabel={t('customer.requests.openBooking', { title: bookingTitle })}
    >
      <View style={styles.bookingHeader}>
        <Avatar uri={booking.provider?.avatarUrl} name={counterpart} size={44} />
        <View style={styles.bookingHeading}>
          <Text style={[typography.bodyStrong, { color: colors.text }]} numberOfLines={2}>
            {bookingTitle}
          </Text>
          <Text style={[typography.caption, { color: colors.textMuted }]} numberOfLines={1}>{counterpart}</Text>
        </View>
        <Badge label={t(bookingStatusKey(status))} tone={bookingTone(status)} />
      </View>
      <View style={styles.bookingFacts}>
        <View style={styles.fact}>
          <CalendarDays size={14} color={colors.textMuted} />
          <Text style={[typography.caption, { color: colors.textSecondary }]}>
            {formatDate(booking.scheduledAt ?? booking.createdAt)}
          </Text>
        </View>
        <View style={styles.fact}>
          <CreditCard size={14} color={colors.textMuted} />
          <Text style={[typography.caption, { color: colors.textSecondary }]}>
            {money(booking.agreedPrice, booking.currency)}
          </Text>
        </View>
      </View>
      <View style={styles.stepTrack}>
        {BOOKING_JOURNEY_STEPS.map((label, index) => (
          <View key={label} style={styles.stepBarContainer}>
            <View
              style={[styles.stepBar, { backgroundColor: index <= step ? colors.primary : colors.border }]}
            />
            <Text
              style={[
                typography.caption,
                { color: index <= step ? colors.primaryDark : colors.textMuted, fontSize: 10 },
              ]}
              numberOfLines={2}
            >
              {t(label)}
            </Text>
          </View>
        ))}
      </View>
      <View style={styles.bookingFooter}>
        <View style={styles.bookingFooterCopy}>
          <Text style={[typography.caption, { color: colors.primaryDark, fontWeight: '700' }]}>{t(advice.title)}</Text>
          <Text style={[typography.caption, { color: colors.textMuted }]} numberOfLines={2}>{t(advice.detail)}</Text>
        </View>
        <ChevronRight size={18} color={colors.primary} />
      </View>
    </Card>
  );
}

export default function CustomerRequestsScreen() {
  const router = useRouter();
  const { colors, elevation } = useTheme();
  const { t } = useI18n();
  const [tab, setTab] = useState<'requests' | 'bookings'>('requests');
  const requests = useMyRequests();
  const bookings = useBookings(false);
  const active = tab === 'requests' ? requests : bookings;

  const requestGroups = useMemo(() => {
    const items = requests.data ?? [];
    return {
      needsAction: items.filter((r) => NEEDS_ACTION_REQUEST.has(r.status)),
      upcoming: items.filter((r) => r.status === 'OPEN' || r.status === 'ACCEPTED' || r.status === 'BOOKED'),
      history: items.filter((r) => !ACTIVE_REQUEST.has(r.status)),
    };
  }, [requests.data]);

  const bookingGroups = useMemo(() => {
    const items = bookings.data ?? [];
    return {
      waiting: items.filter((b) => WAITING_BOOKING.has(b.status)),
      upcoming: items.filter((b) => ACTIVE_BOOKING.has(b.status) && !WAITING_BOOKING.has(b.status)),
      history: items.filter((b) => !ACTIVE_BOOKING.has(b.status)),
    };
  }, [bookings.data]);

  const openBooking = (id: string) => router.push({ pathname: '/booking/[id]', params: { id } });
  const openRequest = (id: string) => router.push({ pathname: '/request/[id]', params: { id } });

  return (
    <Screen
      padded={false}
      refreshControl={<RefreshControl refreshing={active.isFetching && !active.isLoading} onRefresh={() => void active.refetch()} tintColor={colors.primary} />}
      contentStyle={{ paddingBottom: spacing.xxxl }}
    >
      <View style={[styles.hero, { backgroundColor: colors.primaryDark }, elevation.raised]}>
        <Image source={{ uri: MARKETPLACE_HERO_IMAGE }} style={StyleSheet.absoluteFill} resizeMode="cover" />
        <View style={styles.heroOverlay} />
        <View style={styles.heroGlow} />
        <View style={styles.heroContent}>
          <View style={styles.heroHeader}>
            <View style={styles.brandRow}>
              <View style={styles.brandDot} />
              <Text style={[typography.eyebrow, { color: colors.white }]}>{t("welcome.brand")}</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('customer.requests.newRequest')}
              onPress={() => router.push('/request/new')}
              style={({ pressed }) => [styles.newRequest, { backgroundColor: colors.gold }, pressed && styles.pressed]}
            >
              <Plus size={16} color={colors.primaryDark} />
              <Text style={[typography.caption, { color: colors.primaryDark, fontWeight: '700' }]}>
                {t('customer.requests.newRequest')}
              </Text>
            </Pressable>
          </View>

          <View style={styles.heroCopy}>
            <Text style={[typography.display, { color: colors.white }]}>{t('customer.requests.title')}</Text>
            <Text style={[typography.body, styles.heroSubtitle]}>{t('customer.requests.subtitle')}</Text>
          </View>

          <View style={styles.heroStats}>
            <HeroStat value={requests.data?.length ?? 0} label={t('customer.requests.requests')} />
            <HeroStat value={requestGroups.needsAction.length} label={t('customer.requests.needsAction.title')} />
            <HeroStat value={bookings.data?.length ?? 0} label={t('customer.requests.bookings')} />
          </View>
        </View>
      </View>

      <View style={styles.body}>
        <SegmentedControl
          options={[
            { label: t('customer.requests.requests'), value: 'requests', count: requests.data?.length },
            { label: t('customer.requests.bookings'), value: 'bookings', count: bookings.data?.length },
          ]}
          value={tab}
          onChange={setTab}
        />

        {active.isError ? (
          <ErrorState message={t('customer.requests.loadError')} onRetry={() => void active.refetch()} />
        ) : tab === 'requests' ? (
          requests.isLoading ? (
            <ListSkeleton rows={4} />
          ) : requests.data?.length ? (
            <View style={{ gap: spacing.xl }}>
              {requestGroups.needsAction.length ? (
                <View style={{ gap: spacing.md }}>
                  <SectionHeader title={t('customer.requests.needsAction.title')} subtitle={t('customer.requests.needsAction.subtitle')} />
                  {requestGroups.needsAction.map((request) => (
                    <MarketplaceRequestCard key={request.id} request={request} onPress={() => openRequest(request.id)} />
                  ))}
                </View>
              ) : null}
              {requestGroups.upcoming.length ? (
                <View style={{ gap: spacing.md }}>
                  <SectionHeader title={t('customer.requests.activeRequests')} />
                  {requestGroups.upcoming.filter((r) => !NEEDS_ACTION_REQUEST.has(r.status)).map((request) => (
                    <MarketplaceRequestCard key={request.id} request={request} onPress={() => openRequest(request.id)} />
                  ))}
                </View>
              ) : null}
              {requestGroups.history.length ? (
                <View style={{ gap: spacing.md }}>
                  <SectionHeader title={t('customer.requests.history')} />
                  {requestGroups.history.map((request) => (
                    <MarketplaceRequestCard key={request.id} request={request} onPress={() => openRequest(request.id)} />
                  ))}
                </View>
              ) : null}
            </View>
          ) : (
            <EmptyState
              title={t('customer.requests.emptyRequests.title')}
              message={t('customer.requests.emptyRequests.body')}
              actionLabel={t('customer.requests.emptyRequests.action')}
              onAction={() => router.push('/explore')}
            />
          )
        ) : bookings.isLoading ? (
          <ListSkeleton rows={4} />
        ) : bookings.data?.length ? (
          <View style={{ gap: spacing.xl }}>
            <Card style={[styles.bookingIntro, { backgroundColor: colors.primarySoft, borderColor: colors.primarySoft }]}>
              <View style={[styles.introIcon, { backgroundColor: colors.surface }]}>
                <Sparkles size={20} color={colors.primaryDark} />
              </View>
              <View style={styles.introCopy}>
                <Text style={[typography.eyebrow, { color: colors.primary }]}>{t('customer.requests.bookingIntro.eyebrow')}</Text>
                <Text style={[typography.h2, { color: colors.text }]}>{t('customer.requests.bookingIntro.title')}</Text>
                <Text style={[typography.small, { color: colors.textSecondary }]}>
                  {t('customer.requests.bookingIntro.body')}
                </Text>
              </View>
            </Card>

            <View style={styles.summaryRow}>
              <Card variant="muted" style={styles.summaryCard}>
                <Clock3 size={18} color={colors.warning} />
                <Text style={[typography.metric, { color: colors.text }]}>{bookingGroups.waiting.length}</Text>
                <Text style={[typography.caption, { color: colors.textMuted }]}>{t('customer.requests.summary.waiting')}</Text>
              </Card>
              <Card variant="muted" style={styles.summaryCard}>
                <ShieldCheck size={18} color={colors.primary} />
                <Text style={[typography.metric, { color: colors.text }]}>{bookingGroups.upcoming.length}</Text>
                <Text style={[typography.caption, { color: colors.textMuted }]}>{t('customer.requests.summary.active')}</Text>
              </Card>
              <Card variant="muted" style={styles.summaryCard}>
                <CircleCheck size={18} color={colors.success} />
                <Text style={[typography.metric, { color: colors.text }]}>{bookingGroups.history.filter((b) => b.status === 'COMPLETED').length}</Text>
                <Text style={[typography.caption, { color: colors.textMuted }]}>{t('customer.requests.summary.completed')}</Text>
              </Card>
            </View>

            {bookingGroups.waiting.length ? (
              <View style={{ gap: spacing.md }}>
                <SectionHeader title={t('customer.requests.waiting.title')} subtitle={t('customer.requests.waiting.subtitle')} />
                {bookingGroups.waiting.map((booking) => (
                  <CustomerBookingCard key={booking.id} booking={booking} onPress={() => openBooking(booking.id)} />
                ))}
              </View>
            ) : null}
            {bookingGroups.upcoming.length ? (
              <View style={{ gap: spacing.md }}>
                <SectionHeader title={t('customer.requests.upcoming.title')} subtitle={t('customer.requests.upcoming.subtitle')} />
                {bookingGroups.upcoming.map((booking) => (
                  <CustomerBookingCard key={booking.id} booking={booking} onPress={() => openBooking(booking.id)} />
                ))}
              </View>
            ) : null}
            {bookingGroups.history.length ? (
              <View style={{ gap: spacing.md }}>
                <SectionHeader title={t('customer.requests.past.title')} subtitle={t('customer.requests.past.subtitle')} />
                {bookingGroups.history.map((booking) => (
                  <CustomerBookingCard key={booking.id} booking={booking} onPress={() => openBooking(booking.id)} />
                ))}
              </View>
            ) : null}
          </View>
        ) : (
          <EmptyState
            title={t('customer.requests.emptyBookings.title')}
            message={t('customer.requests.emptyBookings.body')}
            actionLabel={t('customer.requests.emptyBookings.action')}
            onAction={() => router.push('/request/new')}
          />
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xl,
    gap: spacing.lg,
    overflow: 'hidden',
    borderBottomLeftRadius: radius.xl,
    borderBottomRightRadius: radius.xl,
  },
  heroOverlay: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(4, 38, 29, 0.76)' },
  heroGlow: {
    position: 'absolute',
    width: 240,
    height: 240,
    borderRadius: 120,
    backgroundColor: 'rgba(216, 166, 78, 0.18)',
    top: -120,
    right: -70,
  },
  heroContent: { gap: spacing.lg },
  heroHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  brandDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#B8893B' },
  newRequest: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  heroCopy: { gap: spacing.sm },
  heroSubtitle: { color: 'rgba(255,255,255,0.82)', maxWidth: 310 },
  heroStats: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    borderRadius: radius.lg,
    paddingVertical: spacing.md,
  },
  heroStat: { flex: 1, alignItems: 'center', gap: 1, paddingHorizontal: spacing.xs },
  heroStatLabel: { color: 'rgba(255,255,255,0.72)', textAlign: 'center' },
  body: { paddingHorizontal: spacing.lg, paddingTop: spacing.xl, gap: spacing.lg },
  pressed: { opacity: 0.85 },
  bookingIntro: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md, padding: spacing.lg, borderRadius: radius.lg },
  introIcon: { width: 44, height: 44, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  introCopy: { flex: 1, gap: spacing.xs },
  summaryRow: { flexDirection: 'row', gap: spacing.sm },
  summaryCard: { flex: 1, minWidth: 0, gap: spacing.xs, alignItems: 'flex-start' },
  bookingCard: { gap: spacing.md },
  bookingHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  bookingHeading: { flex: 1, gap: 2 },
  bookingFacts: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  fact: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  stepTrack: { flexDirection: 'row', gap: spacing.xs },
  stepBarContainer: { flex: 1, minWidth: 0, gap: 5 },
  stepBar: { height: 4, borderRadius: 2 },
  bookingFooter: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingTop: spacing.xs },
  bookingFooterCopy: { flex: 1, gap: 2 },
});
