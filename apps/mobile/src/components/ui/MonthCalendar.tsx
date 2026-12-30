import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { ChevronLeft, ChevronRight } from '@/src/components/icons';
import { IconButton } from '@/src/components/ui/IconButton';
import { Text } from '@/src/components/ui/Typography';
import { useI18n } from '@/src/i18n';
import { useTheme } from '@/src/theme/ThemeProvider';
import { hit, radius, spacing, typography } from '@/src/theme/metrics';
import { isoDate } from '@/src/utils/format';

const MONTHS_AHEAD = 18;

/** The days of one month in weeks from Monday; empty places before the first day. */
export function monthDays(year: number, month: number): (string | null)[] {
  const before = (new Date(year, month, 1).getDay() + 6) % 7;
  const count = new Date(year, month + 1, 0).getDate();
  return [...Array<null>(before).fill(null), ...Array.from({ length: count }, (_, day) => isoDate(new Date(year, month, day + 1)))];
}

/** One month to pick a day from. Without `from` and `to`: today and later. */
export function MonthCalendar({ value, from, to, onChange }: { value: string; from?: string; to?: string; onChange: (day: string) => void }) {
  const { t, date } = useI18n();
  const { colors } = useTheme();
  const today = isoDate(new Date());
  const earliest = from ?? today;
  const now = new Date();
  const monthsAway = (day: string) => (Number(day.slice(0, 4)) - now.getFullYear()) * 12 + Number(day.slice(5, 7)) - 1 - now.getMonth();
  const outside = (day: string) => day < earliest || (to !== undefined && day > to);
  const [offset, setOffset] = useState(() => (value && !outside(value) ? monthsAway(value) : 0));
  const first = new Date(now.getFullYear(), now.getMonth() + offset, 1);

  return (
    <View style={[styles.card, { backgroundColor: colors.surface }]}>
      <View style={styles.head}>
        <IconButton icon={<ChevronLeft size={20} />} label={t('core.monthBefore')} disabled={offset <= monthsAway(earliest)} onPress={() => setOffset(offset - 1)} />
        <Text style={[typography.bodyStrong, styles.month, { color: colors.text }]}>{date(first, { month: 'long', year: 'numeric' })}</Text>
        <IconButton icon={<ChevronRight size={20} />} label={t('core.monthAfter')} disabled={offset >= (to ? monthsAway(to) : MONTHS_AHEAD)} onPress={() => setOffset(offset + 1)} />
      </View>
      <View style={styles.days}>
        {Array.from({ length: 7 }, (_, index) => (
          // 1 January 2024 was a Monday.
          <Text key={index} numberOfLines={1} style={[typography.caption, styles.place, styles.name, { color: colors.textMuted }]}>
            {date(new Date(2024, 0, 1 + index), { weekday: 'short' })}
          </Text>
        ))}
        {monthDays(first.getFullYear(), first.getMonth()).map((day, index) =>
          day ? (
            <Pressable
              key={day}
              accessibilityRole="button"
              accessibilityLabel={date(`${day}T00:00:00`, { dateStyle: 'full' })}
              accessibilityState={{ selected: day === value, disabled: outside(day) }}
              disabled={outside(day)}
              onPress={() => onChange(day)}
              style={[styles.place, styles.day]}
            >
              <View style={[styles.round, day === value && { backgroundColor: colors.night }]}>
                <Text style={[typography.body, { color: day === value ? colors.white : colors.text }, outside(day) && styles.past]}>{Number(day.slice(8))}</Text>
              </View>
            </Pressable>
          ) : (
            <View key={`empty-${index}`} style={styles.place} />
          ),
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.xl, padding: spacing.md, gap: spacing.sm },
  head: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  month: { flex: 1, textAlign: 'center' },
  days: { flexDirection: 'row', flexWrap: 'wrap' },
  // A seventh of the width; a hair less, or rounding pushes Sunday to the next line.
  place: { width: '14.28%', alignItems: 'center', justifyContent: 'center' },
  name: { textAlign: 'center', paddingVertical: spacing.xs },
  day: { height: hit.min },
  round: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  past: { opacity: 0.3 },
});
