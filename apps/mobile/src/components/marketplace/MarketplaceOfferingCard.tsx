import { useI18n } from '@/src/i18n';
import { BadgeCheck, MapPin, Star } from '@/src/components/icons';
import { Image } from 'expo-image';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/src/components/ui/Typography';
import { usePricingLabel } from '@/src/components/domain/Pricing';
import { useTheme } from '@/src/theme/ThemeProvider';
import { radius, spacing, typography } from '@/src/theme/metrics';
import { tradeFor } from '@/src/theme/trades';
import type { OfferingItem } from '@/src/types/api';
import { formatBusinessName } from '@/src/utils/format';

export function MarketplaceOfferingCard({
  offering,
  onPress,
  onBook,
}: {
  offering: OfferingItem;
  onPress: () => void;
  onBook?: () => void;
}) {
  const { t } = useI18n();
  const { colors, elevation } = useTheme();
  const pricing = usePricingLabel();
  const provider = offering.provider;
  const title = offering.title || offering.service?.name || t("ui.local-service");
  const category = offering.service?.category?.name || offering.service?.name || title;
  const imageUri = offering.images?.[0]?.url ?? null;
  const providerName = provider?.businessName ? formatBusinessName(provider.businessName) : t('provider.localProfessional');
  const rating = provider?.rating;
  const city = provider?.location?.city;
  const trade = tradeFor(offering.service?.category?.name, offering.service?.name, title);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${t('ui.open')}: ${title}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: colors.surface },
        elevation.subtle,
        pressed && styles.pressed,
      ]}
    >
      <View style={styles.imageWrap}>
        {imageUri ? (
          <Image source={{ uri: imageUri }} style={styles.image} contentFit="cover" cachePolicy="memory-disk" transition={150} />
        ) : (
          <View style={[styles.image, styles.iconFallback, { backgroundColor: colors.surfaceAlt }]}>
            <trade.icon size={64} color={colors.text} strokeWidth={1.6} />
          </View>
        )}
        <View style={[styles.imageBadge, { backgroundColor: colors.surface }]}>
          <Text style={[typography.caption, { color: colors.primaryDark }]} numberOfLines={1}>
            {category}
          </Text>
        </View>
      </View>

      <View style={styles.body}>
        <Text style={[typography.bodyStrong, { color: colors.text }]} numberOfLines={2}>
          {title}
        </Text>

        <View style={styles.providerRow}>
          <Text style={[typography.small, { color: colors.textSecondary, flex: 1 }]} numberOfLines={1}>
            {providerName}
          </Text>
          {provider?.verificationStatus === 'VERIFIED' ? <BadgeCheck size={15} color={colors.primary} /> : null}
          {provider?.adminVerified ? <BadgeCheck size={15} color={colors.gold} /> : null}
        </View>

        <View style={styles.metaRow}>
          <View style={styles.rating}>
            <Star size={13} color={colors.gold} fill={colors.gold} />
            <Text style={[typography.caption, { color: colors.text }]}>
              {typeof rating === 'number' && rating > 0 ? rating.toFixed(1) : t("provider.requests.tab.new")}
            </Text>
            {provider?.reviewCount ? (
              <Text style={[typography.caption, { color: colors.textMuted }]}>({provider.reviewCount})</Text>
            ) : null}
          </View>
          <View style={styles.location}>
            <MapPin size={13} color={colors.textMuted} />
            <Text style={[typography.caption, { color: colors.textMuted }]} numberOfLines={1}>
              {city || t("ui.rwanda-2")}
            </Text>
          </View>
        </View>

        <View style={styles.footer}>
          <Text style={[typography.small, { color: colors.primaryDark, fontWeight: '700', flex: 1 }]} numberOfLines={1}>
            {pricing(offering)}
          </Text>
          {onBook ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`${t('ui.book')}: ${title}`}
              onPress={onBook}
              style={({ pressed }) => [styles.bookButton, { backgroundColor: colors.primary }, pressed && styles.pressed]}
            >
              <Text style={[typography.caption, { color: colors.textOnPrimary, fontWeight: '700' }]}>{t("ui.book")}</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { width: 268, borderRadius: radius.xl, overflow: 'hidden' },
  pressed: { opacity: 0.88 },
  imageWrap: { height: 128 },
  image: { width: '100%', height: '100%' },
  iconFallback: { alignItems: 'center', justifyContent: 'center' },
  imageBadge: {
    position: 'absolute',
    left: spacing.sm,
    bottom: spacing.sm,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    maxWidth: '80%',
  },
  body: { padding: spacing.md, gap: spacing.xs },
  providerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  metaRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  rating: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  location: { flexDirection: 'row', alignItems: 'center', gap: 3, flexShrink: 1 },
  footer: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.xs },
  bookButton: { borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: 7 },
});
