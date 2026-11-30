import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/src/components/ui/Typography';
import { useI18n, type TranslationKey } from '@/src/i18n';
import { useTheme } from '@/src/theme/ThemeProvider';
import { radius, spacing, typography } from '@/src/theme/metrics';
import type { OfferingItem, PricingMode } from '@/src/types/api';

type PricingSource = Pick<OfferingItem, 'pricingMode' | 'priceType' | 'basePrice' | 'currency'>;

export function resolvePricingMode(offering?: PricingSource | null): PricingMode {
  if (offering?.pricingMode === 'FIXED' || offering?.pricingMode === 'STARTING_FROM' || offering?.pricingMode === 'DISCUSS') {
    return offering.pricingMode;
  }
  if (offering?.priceType === 'STARTING_FROM' && offering.basePrice != null) return 'STARTING_FROM';
  if (offering?.priceType === 'CUSTOM_QUOTE' || offering?.basePrice == null) return 'DISCUSS';
  return 'FIXED';
}

export function useMoneyLabel() {
  const { t, number } = useI18n();
  return (amount?: number | string | null, currency?: string | null) => {
    if (amount === null || amount === undefined || amount === '' || Number.isNaN(Number(amount))) {
      return t('pricing.discuss');
    }
    return t('pricing.amount', {
      amount: number(Number(amount)),
      currency: currency ?? '',
    }).trim();
  };
}

export function usePricingLabel() {
  const { t } = useI18n();
  const money = useMoneyLabel();
  return (offering?: PricingSource | null) => {
    const mode = resolvePricingMode(offering);
    if (mode === 'DISCUSS' || offering?.basePrice == null) return t('pricing.discuss');
    const amount = money(offering.basePrice, offering.currency ?? null);
    return mode === 'STARTING_FROM' ? t('pricing.fromAmount', { amount }) : amount;
  };
}

export function pricingModeLabelKey(mode: PricingMode): TranslationKey {
  if (mode === 'STARTING_FROM') return 'pricing.startingPrice';
  if (mode === 'DISCUSS') return 'pricing.discuss';
  return 'pricing.fixedPrice';
}

export function PricingModeCards({
  value,
  onChange,
}: {
  value: PricingMode;
  onChange: (mode: PricingMode) => void;
}) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const options: Array<{ mode: PricingMode; label: TranslationKey; hint: TranslationKey }> = [
    { mode: 'FIXED', label: 'pricing.fixedPrice', hint: 'provider.offering.fixedHint' },
    { mode: 'STARTING_FROM', label: 'pricing.startingPrice', hint: 'provider.offering.startingHint' },
    { mode: 'DISCUSS', label: 'pricing.discuss', hint: 'provider.offering.discussHint' },
  ];

  return (
    <View style={styles.options}>
      {options.map((option) => {
        const selected = value === option.mode;
        return (
          <Pressable
            key={option.mode}
            accessibilityRole="radio"
            accessibilityLabel={t(option.label)}
            accessibilityState={{ selected }}
            onPress={() => onChange(option.mode)}
            style={[
              styles.option,
              {
                backgroundColor: selected ? colors.primarySoft : colors.surfaceAlt,
                borderColor: selected ? colors.primary : colors.border,
              },
            ]}
          >
            <View style={styles.optionText}>
              <Text style={[typography.bodyStrong, { color: selected ? colors.primary : colors.text }]}>
                {t(option.label)}
              </Text>
              <Text style={[typography.small, { color: colors.textSecondary }]}>{t(option.hint)}</Text>
            </View>
            <View
              style={[
                styles.radio,
                { borderColor: selected ? colors.primary : colors.border },
                selected && { backgroundColor: colors.primary },
              ]}
            />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  options: { gap: spacing.sm },
  option: {
    borderWidth: 1,
    borderRadius: radius.md,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  optionText: { flex: 1, gap: spacing.xs },
  radio: { width: 18, height: 18, borderRadius: 9, borderWidth: 2 },
});
