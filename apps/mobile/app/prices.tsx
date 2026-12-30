import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { useGuideAmount, useGuidePrices } from '@/src/components/domain/PriceGuide';
import { TradePicture } from '@/src/components/domain/TradeTile';
import { PageHero } from '@/src/components/layout/PageHero';
import { Button } from '@/src/components/ui/Button';
import { Screen } from '@/src/components/ui/Screen';
import { ListSkeleton } from '@/src/components/ui/Skeleton';
import { EmptyState, ErrorState } from '@/src/components/ui/States';
import { Text } from '@/src/components/ui/Typography';
import { useI18n } from '@/src/i18n';
import { useTheme } from '@/src/theme/ThemeProvider';
import { borderWidth, radius, spacing, typography } from '@/src/theme/metrics';

/** What services usually cost, as our team checked and published it. */
export default function PricesScreen() {
  const { t, workName } = useI18n();
  const { colors } = useTheme();
  const router = useRouter();
  const guide = useGuidePrices();
  const amount = useGuideAmount();
  const prices = guide.data ?? [];
  const groups = [...new Map(prices.map(({ category }) => [category.slug, category])).values()];
  // The oldest check: it is true for every price here.
  const checked = prices.map((price) => price.checkedAt).sort()[0];
  return (
    <Screen padded={false} contentStyle={styles.page}>
      <PageHero back title={t('guide.title')} subtitle={t('guide.intro')} />
      <View style={styles.body}>
        {guide.isPending ? (
          <ListSkeleton rows={4} />
        ) : guide.isError ? (
          <ErrorState message={t('core.loadError')} onRetry={() => void guide.refetch()} />
        ) : !prices.length ? (
          <EmptyState title={t('guide.empty')} message={t('guide.emptyBody')} actionLabel={t('guide.ask')} onAction={() => router.push('/request/new')} />
        ) : (
          <>
            <Text style={[typography.small, { color: colors.textMuted }]}>{t('guide.checked')} {checked.slice(5, 7)}/{checked.slice(0, 4)}</Text>
            {groups.map((category) => (
              <View key={category.slug}>
                <View style={styles.group}>
                  <View style={[styles.picture, { backgroundColor: colors.surface }]}><TradePicture of={[category.name, category.slug]} size={52} /></View>
                  <Text accessibilityRole="header" style={[typography.h2, styles.fill, { color: colors.text }]}>{workName(category.name)}</Text>
                </View>
                {prices.filter((price) => price.category.slug === category.slug).map((price) => (
                  <View key={price.serviceId} style={[styles.price, { borderBottomColor: colors.border }]}>
                    <View style={styles.fill}>
                      <Text style={[typography.bodyStrong, { color: colors.text }]}>{price.name}</Text>
                      <Text style={[typography.small, { color: colors.text }]}>{amount(price)}</Text>
                      {price.withoutParts ? <Text style={[typography.small, { color: colors.textMuted }]}>{t('guide.withoutParts')}</Text> : null}
                    </View>
                    <Button
                      label={t('guide.ask')}
                      accessibilityLabel={`${t('guide.ask')}: ${price.name}`}
                      variant="secondary"
                      size="sm"
                      onPress={() => router.push({ pathname: '/request/new', params: { serviceId: price.serviceId } })}
                    />
                  </View>
                ))}
              </View>
            ))}
          </>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { paddingBottom: spacing.xxl },
  body: { padding: spacing.lg, gap: spacing.xl },
  group: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  picture: { width: 52, height: 52, borderRadius: radius.lg, overflow: 'hidden' },
  price: { gap: spacing.md, paddingVertical: spacing.lg, borderBottomWidth: borderWidth.thin, alignItems: 'flex-start' },
  fill: { flexShrink: 1, minWidth: 0, gap: 2 },
});
