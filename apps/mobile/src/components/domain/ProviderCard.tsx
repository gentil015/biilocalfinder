import { BadgeCheck, Heart } from '@/src/components/icons';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/src/components/ui/Typography';
import { AvailabilityBadge, RatingRow, VerificationBadge } from '@/src/components/ui/Badges';
import { ProviderPhoto } from '@/src/components/domain/ProviderPhoto';
import { Card } from '@/src/components/ui/Card';
import { useMoneyLabel } from '@/src/components/domain/Pricing';
import { useI18n } from '@/src/i18n';
import { formatAddress, formatBusinessName } from '@/src/utils/format';
import { useTheme } from '@/src/theme/ThemeProvider';
import { radius, spacing, typography } from '@/src/theme/metrics';
import type { ProviderDetail } from '@/src/types/api';

/** One row: the picture beside what helps to choose, so several people fit on a screen. */
export function ProviderCard({
  provider,
  onPress,
  onFavorite,
  isFavorite = false,
}: {
  provider: ProviderDetail;
  onPress: () => void;
  onFavorite?: () => void;
  isFavorite?: boolean;
}) {
  const { colors } = useTheme();
  const { t, workName } = useI18n();
  const money = useMoneyLabel();
  const imageUri = provider.logoUrl ?? provider.avatarUrl;
  const locationLabel = [formatAddress(provider.location?.city ?? provider.city), provider.distanceKm != null ? `${provider.distanceKm.toFixed(1)} km` : null]
    .filter(Boolean)
    .join(' · ');
  const place = locationLabel || (provider.servesArea ? t('providerCard.servesArea') : '');
  const displayName = formatBusinessName(provider.businessName);
  const doing = provider.serviceNames?.map(workName).join(' · ');

  const rated = typeof provider.rating === 'number' && Number.isFinite(provider.rating) && provider.rating > 0;

  return (
    <Card onPress={onPress} style={styles.card}>
      <View style={styles.picture}>
        <ProviderPhoto uri={imageUri} name={displayName} of={[...(provider.serviceNames ?? []), provider.description, displayName]} size={104} />
      </View>
      <View style={styles.body}>
        <View style={styles.nameRow}>
          <Text style={[typography.h3, styles.name, { color: colors.text }]} numberOfLines={1}>{displayName}</Text>
          {provider.businessVerified ? <BadgeCheck size={18} color={colors.success} /> : null}
        </View>
        {doing ? <Text style={[typography.small, { color: colors.textSecondary }]} numberOfLines={2}>{doing}</Text> : null}
        <View style={styles.badges}>
          {rated ? (
            <RatingRow rating={provider.rating!} count={typeof provider.reviewCount === 'number' ? provider.reviewCount : undefined} />
          ) : (
            <Text style={[typography.caption, { color: colors.textMuted }]}>{t('core.new')}</Text>
          )}
          <VerificationBadge status={provider.verificationStatus} adminVerified={provider.adminVerified} />
          <AvailabilityBadge status={provider.availabilityStatus} availability={provider.availability} />
        </View>
        {place ? <Text style={[typography.caption, { color: colors.textMuted }]} numberOfLines={1}>{place}</Text> : null}
        <Text style={[typography.bodyStrong, { color: colors.text }]}>
          {provider.startingPrice == null
            ? t('pricing.discuss')
            : t('pricing.fromAmount', { amount: money(provider.startingPrice, provider.currency) })}
        </Text>
      </View>
      {onFavorite ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t(isFavorite ? 'providerCard.removeFavorite' : 'providerCard.addFavorite')}
          accessibilityState={{ selected: isFavorite }}
          onPress={onFavorite}
          hitSlop={8}
          style={[styles.favorite, { backgroundColor: colors.surfaceElevated }]}
        >
          <Heart size={18} color={isFavorite ? colors.danger : colors.text} fill={isFavorite ? colors.danger : 'transparent'} />
        </Pressable>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { padding: 0, gap: 0, flexDirection: 'row', overflow: 'hidden' },
  // The photo fills the whole height of the card, however long the words are.
  picture: { width: 124, minHeight: 156, alignSelf: 'stretch' },
  favorite: {
    position: 'absolute',
    top: spacing.sm,
    left: spacing.sm,
    width: 38,
    height: 38,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { flex: 1, minWidth: 0, justifyContent: 'center', paddingHorizontal: spacing.lg, paddingVertical: spacing.md, gap: 6 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  name: { flexShrink: 1 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.xs },
});
