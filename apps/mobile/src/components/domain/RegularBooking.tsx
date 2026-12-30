import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { CalendarDays, Repeat } from '@/src/components/icons';
import { useMoneyLabel } from '@/src/components/domain/Pricing';
import { BottomSheet } from '@/src/components/ui/BottomSheet';
import { Button } from '@/src/components/ui/Button';
import { Card, SectionHeader } from '@/src/components/ui/Card';
import { Chip } from '@/src/components/ui/Chip';
import { ConfirmDialog } from '@/src/components/ui/ConfirmDialog';
import { FieldLabel } from '@/src/components/ui/FieldLabel';
import { MonthCalendar } from '@/src/components/ui/MonthCalendar';
import { Notice } from '@/src/components/ui/Notice';
import { Text } from '@/src/components/ui/Typography';
import { useI18n } from '@/src/i18n';
import { REGULAR_EVERY, regularApi, type RegularEvery } from '@/src/services/api/endpoints/regular';
import { toApiError } from '@/src/services/api/errors';
import { useTheme } from '@/src/theme/ThemeProvider';
import { spacing, typography } from '@/src/theme/metrics';
import type { BookingItem } from '@/src/types/api';
import { firstVisit, visitTime } from '@/src/utils/first-visit';
import { formatBusinessName, formatDisplayName } from '@/src/utils/format';

const EVERY = { WEEK: 'regular.everyWeek', TWO_WEEKS: 'regular.everyTwoWeeks', MONTH: 'regular.everyMonth' } as const;
const WHEN: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'Africa/Kigali' };
const TIMES = Array.from({ length: 13 }, (_, hour) => `${String(hour + 6).padStart(2, '0')}:00`);

/** The same work with the same person: ask for it, answer it, see the next visit, stop it. */
export function RegularCard({ booking, name }: { booking: BookingItem; name: string }) {
  const { t, date } = useI18n();
  const { colors } = useTheme();
  const money = useMoneyLabel();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [stopping, setStopping] = useState(false);
  const [every, setEvery] = useState<RegularEvery>('WEEK');
  const [first, setFirst] = useState(() => firstVisit(booking.scheduledAt));
  const [picking, setPicking] = useState(false);
  const act = useMutation({
    mutationFn: (work: () => Promise<unknown>) => work(),
    onSettled: () => setStopping(false),
    onSuccess: () => {
      setOpen(false);
      return Promise.all([['booking'], ['bookings'], ['requests'], ['regular']].map((queryKey) => queryClient.invalidateQueries({ queryKey })));
    },
  });
  const client = booking.viewerRole === 'CLIENT';
  const regular = booking.regular;
  const running = regular && (regular.status === 'ASKED' || regular.status === 'ACTIVE') ? regular : null;
  if (!running && !(client && booking.status === 'COMPLETED')) return null;

  const small = [typography.small, { color: colors.textSecondary }];
  const problem = act.error ? <Notice message={toApiError(act.error).message} tone="error" /> : null;
  const title = (text: string) => (
    <View style={styles.row}>
      <Repeat size={20} color={colors.textMuted} />
      <Text accessibilityRole="header" style={[typography.h3, styles.fill, { color: colors.text }]}>{text}</Text>
    </View>
  );

  if (!running) {
    const times = TIMES.includes(first.time) ? TIMES : [first.time, ...TIMES];
    return (
      <Card>
        {title(t('regular.title', { name }))}
        <Text style={small}>{t(regular?.status === 'DECLINED' ? 'regular.declined' : 'regular.intro', { name })}</Text>
        <Button label={t('regular.plan')} variant="secondary" fullWidth onPress={() => { act.reset(); setOpen(true); }} />
        <BottomSheet
          visible={open}
          title={t('regular.title', { name })}
          onClose={() => setOpen(false)}
          footer={
            <Button
              label={t('regular.ask', { name })}
              loading={act.isPending}
              fullWidth
              onPress={() => act.mutate(() => regularApi.ask({ bookingId: booking.id, every, startAt: visitTime(first.day, first.time) }))}
            />
          }
        >
          <View style={styles.form}>
            <FieldLabel label={t('regular.often')} />
            <View style={styles.chips}>
              {REGULAR_EVERY.map((value) => <Chip key={value} label={t(EVERY[value])} selected={every === value} onPress={() => setEvery(value)} />)}
            </View>
            <FieldLabel label={t('regular.firstDay')} />
            <Button
              label={date(`${first.day}T00:00:00`, { weekday: 'long', day: 'numeric', month: 'long' })}
              icon={<CalendarDays size={18} color={colors.text} />}
              variant="secondary"
              fullWidth
              onPress={() => setPicking(!picking)}
            />
            {picking ? (
              <MonthCalendar
                value={first.day}
                onChange={(day) => {
                  setFirst({ ...first, day });
                  setPicking(false);
                }}
              />
            ) : null}
            <FieldLabel label={t('core.time')} />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.times}>
              {times.map((time) => <Chip key={time} label={time} selected={first.time === time} onPress={() => setFirst({ ...first, time })} />)}
            </ScrollView>
            <Text style={small}>{`${t('regular.samePrice', { price: money(booking.agreedPrice, booking.currency) })} ${t('regular.mustAgree', { name })}`}</Text>
            {problem}
          </View>
        </BottomSheet>
      </Card>
    );
  }

  const asked = running.status === 'ASKED';
  const answering = asked && !client;
  const next = running.nextBookingId;
  return (
    <Card>
      {title(t(answering ? 'regular.canYou' : asked ? 'regular.waiting' : 'regular.one', { name }))}
      <Text style={[typography.bodyStrong, { color: colors.text }]}>{`${t(EVERY[running.every])} · ${money(running.price, running.currency)}`}</Text>
      <Text style={small}>{`${t(asked ? 'regular.firstVisit' : 'regular.nextVisit')}: ${date(running.nextAt, WHEN)}`}</Text>
      {answering ? <Text style={small}>{t('regular.yesOnce')}</Text> : null}
      {asked ? null : <Text style={small}>{t('regular.skip')}</Text>}
      {stopping ? null : problem}
      {answering ? (
        <>
          <Button label={t('regular.yes')} loading={act.isPending} fullWidth onPress={() => act.mutate(() => regularApi.answer(running.id, true))} />
          <Button label={t('regular.no')} variant="secondary" disabled={act.isPending} fullWidth onPress={() => act.mutate(() => regularApi.answer(running.id, false))} />
        </>
      ) : (
        <>
          {next && next !== booking.id ? (
            <Button label={t('regular.nextVisit')} variant="secondary" fullWidth onPress={() => router.push({ pathname: '/booking/[id]', params: { id: next } })} />
          ) : null}
          <Button
            label={t(asked ? 'regular.takeBack' : 'regular.stop')}
            variant="ghost"
            size="sm"
            disabled={act.isPending}
            onPress={() => (asked ? act.mutate(() => regularApi.stop(running.id)) : setStopping(true))}
          />
        </>
      )}
      <ConfirmDialog
        visible={stopping}
        title={t('regular.stopTitle')}
        message={t('regular.stopBody')}
        confirmLabel={t('regular.stopYes')}
        cancelLabel={t('regular.keep')}
        destructive
        loading={act.isPending}
        onConfirm={() => act.mutate(() => regularApi.stop(running.id))}
        onCancel={() => setStopping(false)}
      />
    </Card>
  );
}

/** In a list of jobs: the regular work of this person, on one side. */
export function RegularList({ side }: { side: 'CLIENT' | 'PROVIDER' }) {
  const { t, date } = useI18n();
  const { colors } = useTheme();
  const router = useRouter();
  const { data } = useQuery({ queryKey: ['regular'], queryFn: regularApi.mine });
  const rows = (data ?? []).filter((row) => row.side === side);
  if (!rows.length) return null;
  return (
    <View style={styles.list}>
      <SectionHeader title={t('regular.many')} />
      {rows.map((row) => {
        const waiting = row.status === 'ASKED';
        const name = side === 'CLIENT' ? formatBusinessName(row.with) : formatDisplayName(row.with);
        const state = waiting ? t(side === 'PROVIDER' ? 'regular.yourAnswer' : 'regular.theirAnswer') : `${t('regular.nextVisit')}: ${date(row.nextAt, WHEN)}`;
        return (
          <Card
            key={row.id}
            accessibilityLabel={`${name}. ${state}`}
            style={waiting && side === 'PROVIDER' ? { backgroundColor: colors.goldSoft } : undefined}
            onPress={() => router.push({ pathname: '/booking/[id]', params: { id: row.bookingId } })}
          >
            <Text style={[typography.bodyStrong, { color: colors.text }]}>{`${name} · ${t(EVERY[row.every])}`}</Text>
            <Text style={[typography.small, { color: colors.text }]}>{state}</Text>
          </Card>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  fill: { flex: 1 },
  form: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  times: { gap: spacing.sm },
  list: { gap: spacing.sm },
});
