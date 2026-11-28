import { CalendarDays, ChevronRight, CircleCheck, Clock3, CreditCard, Plus, ShieldCheck, Sparkles } from 'lucide-react-native';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { RefreshControl, StyleSheet, Text, View } from 'react-native';
import { Avatar, Badge } from '@/src/components/ui/Badges';
import { RequestCard } from '@/src/components/domain/RequestCard';
import { AppScreenHeader } from '@/src/components/ui/AppScreenHeader';
import { Button } from '@/src/components/ui/Button';
import { Card, SectionHeader } from '@/src/components/ui/Card';
import { IconButton } from '@/src/components/ui/IconButton';
import { ListSkeleton } from '@/src/components/ui/Skeleton';
import { Screen } from '@/src/components/ui/Screen';
import { SegmentedControl } from '@/src/components/ui/SegmentedControl';
import { EmptyState, ErrorState } from '@/src/components/ui/States';
import { useBookings, useMyRequests } from '@/src/hooks/queries';
import { useTheme } from '@/src/theme/ThemeProvider';
import { radius, spacing, typography } from '@/src/theme/metrics';
import type { BookingItem } from '@/src/types/api';
import { formatDate, formatMoney, statusLabel } from '@/src/utils/format';

const NEEDS_ACTION_REQUEST = new Set(['QUOTED', 'NEGOTIATING']);
const ACTIVE_REQUEST = new Set(['OPEN', 'QUOTED', 'NEGOTIATING', 'ACCEPTED', 'BOOKED']);
const WAITING_BOOKING = new Set(['ACCEPTED']);
const ACTIVE_BOOKING = new Set(['REQUESTED', 'QUOTED', 'NEGOTIATING', 'ACCEPTED', 'CONFIRMED', 'IN_PROGRESS']);
const BOOKING_STEPS = ['Accepted', 'Confirmed', 'In progress', 'Completed'];
const BOOKING_STATUS_STEP: Record<string, number> = {
  REQUESTED: 0,
  QUOTED: 0,
  NEGOTIATING: 0,
  ACCEPTED: 0,
  CONFIRMED: 1,
  IN_PROGRESS: 2,
  COMPLETED: 3,
  CANCELLED: -1,
};

type BadgeTone = 'neutral' | 'success' | 'warning' | 'danger' | 'accent';

function bookingTone(status: string): BadgeTone {
  if (status === 'COMPLETED') return 'success';
  if (status === 'CANCELLED') return 'danger';
  if (status === 'CONFIRMED' || status === 'IN_PROGRESS') return 'accent';
  return 'warning';
}

function bookingAdvice(status: string): { title: string; detail: string } {
  switch (status) {
    case 'ACCEPTED':
      return { title: 'Quote accepted', detail: 'Confirm the details with your professional before work begins.' };
    case 'CONFIRMED':
      return { title: 'Booking confirmed', detail: 'Your professional has the job. Get ready for the scheduled time.' };
    case 'IN_PROGRESS':
      return { title: 'Work in progress', detail: 'Your professional is working. Message them if anything changes.' };
    case 'COMPLETED':
      return { title: 'Job complete', detail: 'Review your experience to help other clients.' };
    case 'CANCELLED':
      return { title: 'Booking cancelled', detail: 'This booking is closed. Report an issue if you need help.' };
    default:
      return { title: 'Booking created', detail: 'Your booking details are being prepared.' };
  }
}

function CustomerBookingCard({ booking, onPress }: { booking: BookingItem; onPress: () => void }) {
  const { colors } = useTheme();
  const status = booking.status;
  const step = BOOKING_STATUS_STEP[status] ?? 0;
  const advice = bookingAdvice(status);
  const counterpart = booking.provider?.businessName ?? booking.client?.firstName ?? 'Professional';
  return (
    <Card onPress={onPress} variant="elevated" style={styles.bookingCard} accessibilityLabel={`Open booking ${booking.request?.title ?? ''}`}>
      <View style={styles.bookingHeader}>
        <Avatar uri={booking.provider?.avatarUrl} name={counterpart} size={44} />
        <View style={styles.bookingHeading}>
          <Text style={[typography.bodyStrong, { color: colors.text }]} numberOfLines={2}>
            {booking.request?.title ?? 'Service booking'}
          </Text>
          <Text style={[typography.caption, { color: colors.textMuted }]} numberOfLines={1}>{counterpart}</Text>
        </View>
        <Badge label={statusLabel.booking(status)} tone={bookingTone(status)} />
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
            {formatMoney(booking.agreedPrice, booking.currency)}
          </Text>
        </View>
      </View>
      <View style={styles.stepTrack}>
        {BOOKING_STEPS.map((label, index) => (
          <View
            key={label}
            style={[styles.stepBar, { backgroundColor: status !== 'CANCELLED' && index <= step ? colors.primary : colors.border }]}
          />
        ))}
      </View>
      <View style={styles.bookingFooter}>
        <View style={styles.bookingFooterCopy}>
          <Text style={[typography.caption, { color: colors.primaryDark, fontWeight: '700' }]}>{advice.title}</Text>
          <Text style={[typography.caption, { color: colors.textMuted }]} numberOfLines={2}>{advice.detail}</Text>
        </View>
        <ChevronRight size={18} color={colors.primary} />
      </View>
    </Card>
  );
}

export default function CustomerRequestsScreen() {
  const router = useRouter();
  const { colors } = useTheme();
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

  return (
    <Screen
      refreshControl={<RefreshControl refreshing={active.isFetching && !active.isLoading} onRefresh={() => void active.refetch()} tintColor={colors.primary} />}
      contentStyle={{ gap: spacing.lg }}
    >
      <AppScreenHeader
        title="My activity"
        subtitle="Track requests, quotes, and bookings"
        back={false}
        large
        action={<IconButton icon={<Plus size={20} />} label="New request" variant="primary" onPress={() => router.push('/request/new')} />}
      />

      <SegmentedControl
        options={[
          { label: 'Requests', value: 'requests', count: requests.data?.length },
          { label: 'Bookings', value: 'bookings', count: bookings.data?.length },
        ]}
        value={tab}
        onChange={setTab}
      />

      {active.isError ? (
        <ErrorState message="Could not load your activity." onRetry={() => void active.refetch()} />
      ) : tab === 'requests' ? (
        requests.isLoading ? (
          <ListSkeleton rows={4} />
        ) : requests.data?.length ? (
          <View style={{ gap: spacing.xl }}>
            {requestGroups.needsAction.length ? (
              <View style={{ gap: spacing.md }}>
                <SectionHeader title="Needs action" subtitle="Quotes or responses waiting for you" />
                {requestGroups.needsAction.map((request) => (
                  <RequestCard key={request.id} request={request} onPress={() => router.push({ pathname: '/request/[id]', params: { id: request.id } })} />
                ))}
              </View>
            ) : null}
            {requestGroups.upcoming.length ? (
              <View style={{ gap: spacing.md }}>
                <SectionHeader title="Active requests" />
                {requestGroups.upcoming.filter((r) => !NEEDS_ACTION_REQUEST.has(r.status)).map((request) => (
                  <RequestCard key={request.id} request={request} onPress={() => router.push({ pathname: '/request/[id]', params: { id: request.id } })} />
                ))}
              </View>
            ) : null}
            {requestGroups.history.length ? (
              <View style={{ gap: spacing.md }}>
                <SectionHeader title="History" />
                {requestGroups.history.map((request) => (
                  <RequestCard key={request.id} request={request} onPress={() => router.push({ pathname: '/request/[id]', params: { id: request.id } })} />
                ))}
              </View>
            ) : null}
          </View>
        ) : (
          <EmptyState
            title="No requests yet"
            message="Find a professional and send your first service request."
            actionLabel="Browse providers"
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
              <Text style={[typography.eyebrow, { color: colors.primary }]}>YOUR BOOKINGS</Text>
              <Text style={[typography.h2, { color: colors.text }]}>From accepted quote to completed work</Text>
              <Text style={[typography.small, { color: colors.textSecondary }]}>
                Follow each step, message your professional, and review when the job is done.
              </Text>
            </View>
          </Card>

          <View style={styles.summaryRow}>
            <Card variant="muted" style={styles.summaryCard}>
              <Clock3 size={18} color={colors.warning} />
              <Text style={[typography.metric, { color: colors.text }]}>{bookingGroups.waiting.length}</Text>
              <Text style={[typography.caption, { color: colors.textMuted }]}>Waiting</Text>
            </Card>
            <Card variant="muted" style={styles.summaryCard}>
              <ShieldCheck size={18} color={colors.primary} />
              <Text style={[typography.metric, { color: colors.text }]}>{bookingGroups.upcoming.length}</Text>
              <Text style={[typography.caption, { color: colors.textMuted }]}>Active</Text>
            </Card>
            <Card variant="muted" style={styles.summaryCard}>
              <CircleCheck size={18} color={colors.success} />
              <Text style={[typography.metric, { color: colors.text }]}>{bookingGroups.history.filter((b) => b.status === 'COMPLETED').length}</Text>
              <Text style={[typography.caption, { color: colors.textMuted }]}>Completed</Text>
            </Card>
          </View>

          {bookingGroups.waiting.length ? (
            <View style={{ gap: spacing.md }}>
              <SectionHeader title="Waiting for confirmation" subtitle="Your quote is accepted. Confirm the details with your professional." />
              {bookingGroups.waiting.map((booking) => (
                <CustomerBookingCard key={booking.id} booking={booking} onPress={() => openBooking(booking.id)} />
              ))}
            </View>
          ) : null}
          {bookingGroups.upcoming.length ? (
            <View style={{ gap: spacing.md }}>
              <SectionHeader title="Upcoming & active" subtitle="Confirmed work and jobs in progress" />
              {bookingGroups.upcoming.map((booking) => (
                <CustomerBookingCard key={booking.id} booking={booking} onPress={() => openBooking(booking.id)} />
              ))}
            </View>
          ) : null}
          {bookingGroups.history.length ? (
            <View style={{ gap: spacing.md }}>
              <SectionHeader title="Past bookings" subtitle="Completed and cancelled work stays here for your records" />
              {bookingGroups.history.map((booking) => (
                <CustomerBookingCard key={booking.id} booking={booking} onPress={() => openBooking(booking.id)} />
              ))}
            </View>
          ) : null}
        </View>
      ) : (
        <EmptyState title="No bookings yet" message="Accepted quotes become bookings here." actionLabel="Create request" onAction={() => router.push('/request/new')} />
      )}

      <Button label="Request a service" variant="secondary" onPress={() => router.push('/request/new')} fullWidth />
    </Screen>
  );
}

const styles = StyleSheet.create({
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
  stepTrack: { flexDirection: 'row', gap: 4 },
  stepBar: { flex: 1, height: 4, borderRadius: 2 },
  bookingFooter: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingTop: spacing.xs },
  bookingFooterCopy: { flex: 1, gap: 2 },
});
