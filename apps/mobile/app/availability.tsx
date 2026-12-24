import { useI18n } from '@/src/i18n';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Switch, View } from 'react-native';
import { Text } from '@/src/components/ui/Typography';
import { RoleGuardLoading } from '@/src/components/layout/RoleGuardLoading';
import { AppScreenHeader } from '@/src/components/ui/AppScreenHeader';
import { BottomSheet } from '@/src/components/ui/BottomSheet';
import { Button } from '@/src/components/ui/Button';
import { Card, SectionHeader } from '@/src/components/ui/Card';
import { Chip } from '@/src/components/ui/Chip';
import { Notice, type NoticeTone } from '@/src/components/ui/Notice';
import { Screen } from '@/src/components/ui/Screen';
import { ListSkeleton } from '@/src/components/ui/Skeleton';
import { ErrorState } from '@/src/components/ui/States';
import { queryKeys, useAvailability } from '@/src/hooks/queries';
import { useRoleGuard } from '@/src/hooks/useRoleGuard';
import { providerApi } from '@/src/services/api/endpoints/provider';
import { toApiError } from '@/src/services/api/errors';
import { useTheme } from '@/src/theme/ThemeProvider';
import { hit, spacing, typography } from '@/src/theme/metrics';

const DAY_COUNT = 7;
const DAYS_AHEAD = 60;
/** Monday first, as people say it; the server counts from Sunday. */
const WEEK = [1, 2, 3, 4, 5, 6, 0];
const TIMES = Array.from({ length: 48 }, (_, half) => `${String(Math.floor(half / 2)).padStart(2, '0')}:${half % 2 ? '30' : '00'}`);
type Status = 'AVAILABLE' | 'BUSY' | 'UNAVAILABLE';
type Slot = { dayOfWeek: number; startTime: string; endTime: string; isActive: boolean };
type ExceptionItem = { id: string; date: string; isAvailable: boolean; note?: string | null };

const STATUS_LABEL_KEYS = {
  AVAILABLE: 'ui.available',
  BUSY: 'ui.busy',
  UNAVAILABLE: 'ui.unavailable',
} as const;

const DAY_NAME_KEYS = [
  'weekday.full.0',
  'weekday.full.1',
  'weekday.full.2',
  'weekday.full.3',
  'weekday.full.4',
  'weekday.full.5',
  'weekday.full.6',
] as const;

const DEFAULT_SLOTS: Slot[] = Array.from({ length: DAY_COUNT }, (_, dayOfWeek) => ({
  dayOfWeek,
  startTime: '09:00',
  endTime: '17:00',
  isActive: dayOfWeek > 0 && dayOfWeek < 6,
}));

function asRecord(value: unknown): Record<string, unknown> | null {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : null;
}

function splitHours(value: unknown): { startTime: string; endTime: string } | null {
  if (typeof value !== 'string') return null;
  const match = value.match(/^(\d{1,2}:\d{2})\s*[–-]\s*(\d{1,2}:\d{2})$/);
  return match ? { startTime: match[1], endTime: match[2] } : null;
}

function slotFrom(value: unknown, fallback: Slot): Slot {
  const record = asRecord(value);
  if (!record) return { ...fallback, isActive: false };
  const displayHours = splitHours(record.hours);
  const startTime = typeof record.startTime === 'string' && record.startTime ? record.startTime : displayHours?.startTime ?? fallback.startTime;
  const endTime = typeof record.endTime === 'string' && record.endTime ? record.endTime : displayHours?.endTime ?? fallback.endTime;
  const isActive =
    typeof record.isActive === 'boolean' ? record.isActive : Boolean(displayHours || (record.startTime && record.endTime));
  return { dayOfWeek: fallback.dayOfWeek, startTime, endTime, isActive };
}

function hydrateSlots(data: Record<string, unknown> | undefined): Slot[] {
  const source = Array.isArray(data?.raw)
    ? data.raw
    : Array.isArray(data?.weekly)
      ? data.weekly
      : [];
  const byDay = new Map<number, unknown>();
  source.forEach((entry) => {
    const record = asRecord(entry);
    const day = Number(record?.dayOfWeek);
    if (Number.isInteger(day) && day >= 0 && day <= 6) byDay.set(day, entry);
  });
  return DEFAULT_SLOTS.map((fallback) =>
    byDay.has(fallback.dayOfWeek) ? slotFrom(byDay.get(fallback.dayOfWeek), fallback) : { ...fallback, isActive: false },
  );
}

const VALID_TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

function isoDay(offset: number): string {
  const day = new Date();
  day.setDate(day.getDate() + offset);
  return [day.getFullYear(), day.getMonth() + 1, day.getDate()].map((part) => String(part).padStart(2, '0')).join('-');
}

export default function AvailabilityScreen() {
  const { t, date } = useI18n();
  const { ready } = useRoleGuard(['PROVIDER']);
  const queryClient = useQueryClient();
  const { colors } = useTheme();
  const availability = useAvailability();
  const [notice, setNotice] = useState<{ message: string; tone: NoticeTone } | null>(null);
  const [slots, setSlots] = useState<Slot[]>(DEFAULT_SLOTS);
  const [weeklyDirty, setWeeklyDirty] = useState(false);
  const hydratedRef = useRef(false);
  const [picking, setPicking] = useState<{ day: number; edge: 'startTime' | 'endTime' } | null>(null);

  useEffect(() => {
    if (!availability.data) return;
    if (!hydratedRef.current || !weeklyDirty) {
      setSlots(hydrateSlots(availability.data));
      hydratedRef.current = true;
      setWeeklyDirty(false);
    }
  }, [availability.data, weeklyDirty]);

  const status = String(availability.data?.status ?? 'AVAILABLE') as Status;
  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: queryKeys.availability });
  };
  const statusMutation = useMutation({
    mutationFn: (next: Status) => providerApi.setAvailabilityStatus(next),
    onSuccess: async () => {
      setNotice({ message: t('core.saved'), tone: 'success' });
      await invalidate();
    },
    onError: (error) => setNotice({ message: toApiError(error).message, tone: 'error' }),
  });
  const weeklyMutation = useMutation({
    mutationFn: (days: Slot[]) => providerApi.setWeeklyAvailability({ days }),
    onSuccess: async () => {
      hydratedRef.current = false;
      setWeeklyDirty(false);
      setNotice({ message: t('core.saved'), tone: 'success' });
      await invalidate();
    },
    onError: (error) => setNotice({ message: toApiError(error).message, tone: 'error' }),
  });
  const exceptions = ((availability.data?.exceptions ?? []) as ExceptionItem[]);
  const exceptionMutation = useMutation({
    mutationFn: (day: string) => providerApi.addAvailabilityException({ date: day, isAvailable: false }),
    onSuccess: async () => {
      setNotice({ message: t('core.saved'), tone: 'success' });
      await invalidate();
    },
    onError: (error) => setNotice({ message: toApiError(error).message, tone: 'error' }),
  });
  const deleteException = useMutation({
    mutationFn: (id: string) => providerApi.deleteAvailabilityException(id),
    onSuccess: async () => {
      setNotice({ message: t('core.saved'), tone: 'success' });
      await invalidate();
    },
    onError: (error) => setNotice({ message: toApiError(error).message, tone: 'error' }),
  });

  const updateSlot = (day: number, patch: Partial<Slot>) => {
    setWeeklyDirty(true);
    setSlots((current) => current.map((slot) => (slot.dayOfWeek === day ? { ...slot, ...patch } : slot)));
  };

  const saveWeekly = () => {
    const activeSlots = slots.filter((slot) => slot.isActive);
    const invalid = activeSlots.some(
      (slot) =>
        !VALID_TIME.test(slot.startTime) || !VALID_TIME.test(slot.endTime) || slot.startTime >= slot.endTime,
    );
    if (invalid) {
      setNotice({ message: t('core.hoursOrder'), tone: 'error' });
      return;
    }
    setNotice(null);
    weeklyMutation.mutate(activeSlots);
  };

  if (!ready) return <RoleGuardLoading label={t("ui.loading-availability")} />;

  if (availability.isError) {
    return (
      <Screen contentStyle={{ gap: spacing.lg }}>
        <AppScreenHeader title={t('core.workingHours')} />
        <ErrorState message={t("ui.availability-could-not-be-loaded")} onRetry={() => void availability.refetch()} />
      </Screen>
    );
  }

  const off = new Map(exceptions.map((item) => [item.date.slice(0, 10), item]));
  const nextDays = Array.from({ length: DAYS_AHEAD }, (_, index) => isoDay(index));
  // Days already saved but further away than the list stay visible.
  const days = [...new Set([...nextDays, ...[...off.keys()].filter((day) => day > nextDays[0])])].sort();
  const toggleDay = (day: string) => {
    const saved = off.get(day);
    if (saved) deleteException.mutate(saved.id);
    else exceptionMutation.mutate(day);
  };
  const firstOpen = WEEK.map((day) => slots[day]).find((slot) => slot.isActive);
  const editing = picking ? slots[picking.day] : null;

  return (
    <Screen contentStyle={{ gap: spacing.xl, paddingBottom: spacing.xxxl }}>
      <AppScreenHeader title={t('core.workingHours')} />
      <Notice message={notice?.message ?? null} tone={notice?.tone} />
      {availability.isPending ? (
        <ListSkeleton rows={4} />
      ) : (
        <>
          <View>
            <SectionHeader title={t('core.takingWork')} />
            <View style={styles.chips}>
              {(['AVAILABLE', 'BUSY', 'UNAVAILABLE'] as Status[]).map((option) => (
                <Chip
                  key={option}
                  label={t(STATUS_LABEL_KEYS[option])}
                  selected={status === option}
                  disabled={statusMutation.isPending}
                  onPress={() => statusMutation.mutate(option)}
                />
              ))}
            </View>
          </View>

          <View style={{ gap: spacing.md }}>
            <SectionHeader title={t('core.workingHours')} />
            <Card style={{ gap: 0 }}>
              {WEEK.map((day) => {
                const slot = slots[day];
                const name = t(DAY_NAME_KEYS[day]);
                return (
                  <View key={day} style={styles.dayRow}>
                    <Text style={[typography.bodyStrong, styles.fill, { color: colors.text }]}>{name}</Text>
                    {slot.isActive ? (
                      <>
                        <Chip label={slot.startTime} tone="neutral" accessibilityLabel={`${name}, ${t('core.opens')} ${slot.startTime}`} onPress={() => setPicking({ day, edge: 'startTime' })} />
                        <Chip label={slot.endTime} tone="neutral" accessibilityLabel={`${name}, ${t('core.closes')} ${slot.endTime}`} onPress={() => setPicking({ day, edge: 'endTime' })} />
                      </>
                    ) : (
                      <Text style={[typography.small, { color: colors.textMuted }]}>{t('core.closed')}</Text>
                    )}
                    <Switch
                      value={slot.isActive}
                      accessibilityLabel={t('availability.daySwitch', { day: name })}
                      onValueChange={(isActive) => updateSlot(day, { isActive })}
                    />
                  </View>
                );
              })}
            </Card>
            {firstOpen ? (
              <Button
                label={`${t('core.sameHours')}: ${firstOpen.startTime} – ${firstOpen.endTime}`}
                variant="ghost"
                size="sm"
                onPress={() => {
                  setWeeklyDirty(true);
                  setSlots((all) => all.map((slot) => (slot.isActive ? { ...slot, startTime: firstOpen.startTime, endTime: firstOpen.endTime } : slot)));
                }}
              />
            ) : null}
            <Button label={t('core.saveHours')} onPress={saveWeekly} loading={weeklyMutation.isPending} fullWidth />
          </View>

          <View style={{ gap: spacing.sm }}>
            <SectionHeader title={t('core.daysOff')} subtitle={t('core.daysOffHint')} />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
              {days.map((day) => {
                const exception = off.get(day);
                const label = date(`${day}T00:00:00`, { weekday: 'short', day: 'numeric', month: 'short' });
                return (
                  <Chip
                    key={day}
                    label={exception?.isAvailable ? `${label} · ${t('ui.available')}` : label}
                    selected={Boolean(exception)}
                    disabled={exceptionMutation.isPending || deleteException.isPending}
                    onPress={() => toggleDay(day)}
                  />
                );
              })}
            </ScrollView>
          </View>
        </>
      )}

      <BottomSheet
        visible={Boolean(picking)}
        title={picking ? `${t(DAY_NAME_KEYS[picking.day])} · ${t(picking.edge === 'startTime' ? 'core.opens' : 'core.closes')}` : ''}
        onClose={() => setPicking(null)}
      >
        <View style={styles.chips}>
          {TIMES.map((time) => (
            <Chip
              key={time}
              label={time}
              selected={picking && editing ? editing[picking.edge] === time : false}
              onPress={() => {
                if (picking) updateSlot(picking.day, { [picking.edge]: time });
                setPicking(null);
              }}
            />
          ))}
        </View>
      </BottomSheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  dayRow: { minHeight: hit.min + spacing.sm, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  fill: { flex: 1 },
});
