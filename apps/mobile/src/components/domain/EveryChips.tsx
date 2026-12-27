import { StyleSheet, View } from 'react-native';
import { Chip } from '@/src/components/ui/Chip';
import { useI18n } from '@/src/i18n';
import { EVERY_MONTHS, type EveryMonths } from '@/src/services/api/endpoints/growth';
import { spacing } from '@/src/theme/metrics';

/** How often: every month, 3 months, 6 months or year. */
export function EveryChips({ value, onChange, disabled }: { value?: EveryMonths; onChange: (months: EveryMonths) => void; disabled?: boolean }) {
  const { t } = useI18n();
  return (
    <View style={styles.chips}>
      {EVERY_MONTHS.map((months) => (
        <Chip key={months} label={t(`reminders.every${months}`)} selected={value === months} disabled={disabled} onPress={() => onChange(months)} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({ chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm } });
