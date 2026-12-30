import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Check, Navigation } from '@/src/components/icons';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Chip } from '@/src/components/ui/Chip';
import { Notice } from '@/src/components/ui/Notice';
import { Text } from '@/src/components/ui/Typography';
import { useI18n } from '@/src/i18n';
import { requestsApi } from '@/src/services/api/endpoints/requests';
import { toApiError } from '@/src/services/api/errors';
import { useTheme } from '@/src/theme/ThemeProvider';
import { radius, spacing, typography } from '@/src/theme/metrics';
import type { BookingItem } from '@/src/types/api';
import { MINUTES, travelDay } from '@/src/utils/now';

/** "I am on my way" and "I have arrived". The provider presses it; we never follow a phone. */
export function OnTheWay({ booking, name }: { booking: BookingItem; name: string }) {
  const { t, date } = useI18n();
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const [changing, setChanging] = useState(false);
  const say = useMutation({
    mutationFn: (minutes: number | null) => (minutes === null ? requestsApi.arrived(booking.id) : requestsApi.onTheWay(booking.id, minutes)),
    onSuccess: () => {
      setChanging(false);
      return queryClient.invalidateQueries({ queryKey: ['booking', booking.id] });
    },
  });
  const provider = booking.viewerRole === 'PROVIDER';
  if (booking.status !== 'CONFIRMED') return null;
  if (!booking.onTheWayAt && !booking.arrivedAt && (!provider || !travelDay(booking.scheduledAt))) return null;

  const time = booking.arriveBy ? date(booking.arriveBy, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Africa/Kigali' }) : '';
  const [title, body] = booking.arrivedAt
    ? provider
      ? [t('core.wayKnows'), t('core.wayStart')]
      : [t('core.wayHere', { name }), t('core.wayNotSeen')]
    : booking.onTheWayAt
      ? provider
        ? [t('core.wayExpects', { time }), t('core.wayTell')]
        : [t('core.wayComing', { name }), t('core.wayAt', { time })]
      : [t('core.wayGoing'), t('core.wayGoingBody')];
  const choose = provider && !booking.arrivedAt && (!booking.onTheWayAt || changing);

  return (
    <Card style={{ backgroundColor: colors.goldSoft }}>
      <View style={styles.row} accessibilityLiveRegion="polite">
        <View style={[styles.icon, { backgroundColor: colors.night }]}>
          {booking.arrivedAt ? <Check size={22} color={colors.white} /> : <Navigation size={22} color={colors.white} />}
        </View>
        <View style={styles.fill}>
          <Text accessibilityRole="header" style={[typography.h3, { color: colors.text }]}>{title}</Text>
          <Text style={[typography.body, { color: colors.textSecondary }]}>{body}</Text>
        </View>
      </View>
      {choose ? (
        <>
          <Text style={[typography.bodyStrong, { color: colors.text }]}>{t('core.wayMinutes')}</Text>
          <View style={styles.wrap}>
            {MINUTES.map((minutes) => (
              <Chip key={minutes} label={`${minutes} min`} disabled={say.isPending} onPress={() => say.mutate(minutes)} />
            ))}
          </View>
        </>
      ) : null}
      {provider && booking.onTheWayAt && !booking.arrivedAt && !changing ? (
        <>
          <Button label={t('core.wayArrived')} loading={say.isPending} onPress={() => say.mutate(null)} fullWidth />
          <Button label={t('core.wayChange')} variant="ghost" size="sm" disabled={say.isPending} onPress={() => setChanging(true)} />
        </>
      ) : null}
      {say.error ? <Notice message={toApiError(say.error).message} tone="error" /> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: spacing.md },
  icon: { width: 44, height: 44, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  fill: { flex: 1, minWidth: 0 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
