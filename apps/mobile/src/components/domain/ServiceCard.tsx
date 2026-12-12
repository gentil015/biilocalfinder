import { useI18n } from '@/src/i18n';
import { ChevronRight, Sparkles, Tag } from '@/src/components/icons';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/src/components/ui/Typography';
import { Badge } from '@/src/components/ui/Badges';
import { Card } from '@/src/components/ui/Card';
import { useMoneyLabel } from '@/src/components/domain/Pricing';
import { useTheme } from '@/src/theme/ThemeProvider';
import { radius, spacing, typography } from '@/src/theme/metrics';
import { formatCategoryName, formatServiceTitle } from '@/src/utils/format';
import type { ServiceWithCategory } from '@/src/types/api';

export function ServiceCard({
  service,
  onPress,
  variant = 'full',
}: {
  service: ServiceWithCategory;
  onPress: () => void;
  variant?: 'full' | 'compact';
}) {
  const { t } = useI18n();
  const { colors } = useTheme();
  const money = useMoneyLabel();
  const compact = variant === 'compact';
  const categoryLabel = [service.category?.parent?.name, service.category?.name]
    .filter(Boolean)
    .map((name) => formatCategoryName(name))
    .join(' › ');
  const providerCount = service.providerCount ?? 0;
  const priceLabel =
    service.startingPrice != null
      ? t('pricing.fromAmount', { amount: money(service.startingPrice, service.currency) })
      : t("ui.get-quotes");

  return (
    <Card
      onPress={onPress}
      variant="elevated"
      style={[styles.card, compact && styles.compact]}
      accessibilityLabel={`${t('ui.open')}: ${formatServiceTitle(service.name)}`}
    >
      <View style={styles.header}>
        <View style={[styles.icon, { backgroundColor: colors.primarySoft }]}>
          <Sparkles size={18} color={colors.primaryDark} />
        </View>
        <View style={styles.headerText}>
          {categoryLabel ? (
            <Text numberOfLines={1} style={[typography.eyebrow, { color: colors.primary }]}>
              {categoryLabel}
            </Text>
          ) : null}
          <Text numberOfLines={2} style={[typography.bodyStrong, { color: colors.text }]}>
            {formatServiceTitle(service.name)}
          </Text>
        </View>
        <ChevronRight size={18} color={colors.textMuted} />
      </View>
      {!compact && service.description ? (
        <Text numberOfLines={2} style={[typography.small, { color: colors.textSecondary }]}>
          {service.description}
        </Text>
      ) : null}
      <View style={styles.footer}>
        <Badge
          label={t(
            providerCount === 1 ? 'catalog.professionalCountOne' : 'catalog.professionalCount',
            { count: providerCount },
          )}
          tone={providerCount ? 'success' : 'neutral'}
        />
        <View style={[styles.price, { backgroundColor: colors.primarySoft }]}>
          <Tag size={12} color={colors.primaryDark} />
          <Text style={[typography.caption, { color: colors.primaryDark, fontWeight: '700' }]}>{priceLabel}</Text>
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.sm },
  compact: { width: 268 },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  headerText: { flex: 1, gap: 2 },
  icon: { width: 38, height: 38, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm, flexWrap: 'wrap' },
  price: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
});
