import { useI18n } from '@/src/i18n';
import { BadgeCheck, MapPin, Star } from '@/src/components/icons';
import { Image } from 'expo-image';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/src/components/ui/Typography';
import { Avatar, Badge } from '@/src/components/ui/Badges';
import { useMoneyLabel } from '@/src/components/domain/Pricing';
import { useTheme } from '@/src/theme/ThemeProvider';
import { radius, spacing, typography } from '@/src/theme/metrics';
import type { ProviderDetail } from '@/src/types/api';
import { formatAddress, formatBusinessName, truncate } from '@/src/utils/format';

export function MarketplaceProfessionalCard({
  provider,
  onPress,
  onBook,
}: {
  provider: ProviderDetail;
  onPress: () => void;
  onBook?: () => void;
}) {
  const { t } = useI18n();
  const { colors, elevation } = useTheme();
  const money = useMoneyLabel();
  const name = formatBusinessName(provider.businessName);
  const location = [formatAddress(provider.location?.city ?? provider.city), provider.distanceKm != null ? `${provider.distanceKm.toFixed(1)} km` : null]
    .filter(Boolean)
    .join(' · ');
  const verified = provider.verificationStatus === 'VERIFIED' || provider.businessVerified;
  const adminVerified = provider.adminVerified === true;
  const rating = provider.rating;
  const imageUri = provider.logoUrl ?? provider.avatarUrl;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${t('ui.view-profile')}: ${name}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border },
        elevation.subtle,
        pressed && styles.pressed,
      ]}
    >
      <View style={styles.top}>
        {imageUri ? (
          <Image source={{ uri: imageUri }} style={styles.image} contentFit="cover" cachePolicy="memory-disk" />
        ) : (
          <Avatar uri={provider.avatarUrl} name={name} size={52} />
        )}
        <View style={styles.identity}>
          <View style={styles.nameRow}>
            <Text style={[typography.bodyStrong, { color: colors.text, flex: 1 }]} numberOfLines={1}>
              {name}
            </Text>
            {verified ? <BadgeCheck size={16} color={colors.primary} /> : null}
            {adminVerified ? <BadgeCheck size={16} color={colors.gold} /> : null}
          </View>
          <View style={styles.ratingRow}>
            <Star size={13} color={colors.gold} fill={colors.gold} />
            <Text style={[typography.caption, { color: colors.text }]}>
              {typeof rating === 'number' && rating > 0 ? rating.toFixed(1) : t("provider.requests.tab.new")}
            </Text>
            {provider.reviewCount ? (
              <Text style={[typography.caption, { color: colors.textMuted }]}>({provider.reviewCount})</Text>
            ) : null}
            {provider.availabilityStatus === 'AVAILABLE' ? <Badge label={t("ui.available")} tone="success" /> : null}
          </View>
        </View>
      </View>

      <Text style={[typography.small, { color: colors.textSecondary }]} numberOfLines={2}>
        {truncate(provider.description ?? provider.bio ?? t("ui.profile-details-and-services-are-available-o"), 140)}
      </Text>

      <View style={styles.metaRow}>
        <View style={styles.location}>
          <MapPin size={13} color={colors.textMuted} />
          <Text style={[typography.caption, { color: colors.textMuted }]} numberOfLines={1}>
            {location || t("ui.rwanda-3")}
          </Text>
        </View>
      </View>

      <View style={styles.footer}>
        <Text style={[typography.caption, { color: colors.text, fontWeight: '700', flex: 1 }]} numberOfLines={1}>
          {provider.startingPrice == null ? t("ui.contact-for-pricing") : t('pricing.fromAmount', { amount: money(provider.startingPrice, provider.currency) })}
        </Text>
        {onBook ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${t('ui.book')}: ${name}`}
            onPress={onBook}
            style={({ pressed }) => [styles.secondary, { backgroundColor: colors.primarySoft }, pressed && styles.pressed]}
          >
            <Text style={[typography.caption, { color: colors.primaryDark, fontWeight: '700' }]}>{t("ui.book")}</Text>
          </Pressable>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${t('ui.view-profile')}: ${name}`}
          onPress={onPress}
          style={({ pressed }) => [styles.primary, { backgroundColor: colors.primary }, pressed && styles.pressed]}
        >
          <Text style={[typography.caption, { color: colors.textOnPrimary, fontWeight: '700' }]}>{t("ui.view-profile")}</Text>
        </Pressable>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { width: 280, borderRadius: radius.xl, borderWidth: 1, padding: spacing.lg, gap: spacing.sm },
  pressed: { opacity: 0.88 },
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  image: { width: 52, height: 52, borderRadius: radius.md },
  identity: { flex: 1, gap: spacing.xs, minWidth: 0 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: 4, flexWrap: 'wrap' },
  metaRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  location: { flexDirection: 'row', alignItems: 'center', gap: 4, flexShrink: 1 },
  footer: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.xs },
  primary: { borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: 8 },
  secondary: { borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: 8 },
});
