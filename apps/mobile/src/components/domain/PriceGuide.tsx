import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { ChevronRight, Tag } from '@/src/components/icons';
import { useMoneyLabel } from '@/src/components/domain/Pricing';
import { Button } from '@/src/components/ui/Button';
import { Press } from '@/src/components/ui/Press';
import { Text } from '@/src/components/ui/Typography';
import { useI18n } from '@/src/i18n';
import { priceGuideApi, type GuidePrice } from '@/src/services/api/endpoints/price-guide';
import { useTheme } from '@/src/theme/ThemeProvider';
import { radius, spacing, typography } from '@/src/theme/metrics';

export const useGuidePrices = () => useQuery({ queryKey: ['price-guide'], queryFn: priceGuideApi.published, staleTime: 5 * 60_000 });

/** "RWF 10,000 – RWF 20,000 for the whole job" */
export function useGuideAmount() {
  const { t } = useI18n();
  const money = useMoneyLabel();
  return (price: GuidePrice) =>
    `${money(price.low, price.currency)}${price.high > price.low ? ` – ${money(price.high, price.currency)}` : ''} ${t(`guide.${price.unit}`)}`;
}

/** The usual price of one service, or nothing when no price was checked yet. */
export function UsualPrice({ serviceId, short = false }: { serviceId?: string; short?: boolean }) {
  const { t } = useI18n();
  const { colors } = useTheme();
  const router = useRouter();
  const amount = useGuideAmount();
  const price = useGuidePrices().data?.find((item) => item.serviceId === serviceId);
  if (!price) return null;
  if (short) {
    return (
      <Text accessibilityLiveRegion="polite" style={[typography.small, { color: colors.textSecondary }]}>
        {t('guide.usualShort')} <Text style={[typography.small, { color: colors.text, fontWeight: '700' }]}>{amount(price)}</Text>
      </Text>
    );
  }
  return (
    <View style={[styles.card, { backgroundColor: colors.surface }]}>
      <Text accessibilityRole="header" style={[typography.h3, { color: colors.text }]}>{t('guide.usual')}</Text>
      <Text style={[typography.bodyStrong, { color: colors.text }]}>{amount(price)}</Text>
      <Text style={[typography.small, { color: colors.textSecondary }]}>
        {price.withoutParts ? `${t('guide.withoutParts')} ` : ''}{t('guide.note')}
      </Text>
      <Button label={t('guide.all')} variant="ghost" size="sm" onPress={() => router.push('/prices')} />
    </View>
  );
}

/** For the home page: the way to all prices, once there are some. */
export function PricesLink() {
  const { t } = useI18n();
  const { colors } = useTheme();
  const router = useRouter();
  if (!useGuidePrices().data?.length) return null;
  return (
    <Press accessibilityRole="button" accessibilityLabel={t('guide.title')} onPress={() => router.push('/prices')} style={[styles.card, styles.link, { backgroundColor: colors.surface }]}>
      <Tag size={22} color={colors.text} />
      <Text style={[typography.bodyStrong, styles.fill, { color: colors.text }]}>{t('guide.title')}</Text>
      <ChevronRight size={18} color={colors.textMuted} />
    </Press>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm, padding: spacing.lg, borderRadius: radius.xl },
  link: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  fill: { flex: 1, minWidth: 0 },
});
