import { ArrowRight, BadgeCheck, Heart, MapPin, Shield } from '@/src/components/icons';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/src/components/ui/Typography';
import { AvailabilityBadge, AvailabilityDetails, Avatar, RatingRow, VerificationBadge } from '@/src/components/ui/Badges';
import { Card } from '@/src/components/ui/Card';
import { useMoneyLabel } from '@/src/components/domain/Pricing';
import { useI18n } from '@/src/i18n';
import { formatAddress, formatBusinessName, truncate } from '@/src/utils/format';
import { useTheme } from '@/src/theme/ThemeProvider';
import { radius, spacing, typography } from '@/src/theme/metrics';
import { tradeFor } from '@/src/theme/trades';
import type { ProviderDetail } from '@/src/types/api';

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
  const { t } = useI18n();
  const money = useMoneyLabel();
  const imageUri = provider.logoUrl ?? provider.avatarUrl;
  const locationLabel = [formatAddress(provider.location?.city ?? provider.city), provider.distanceKm != null ? `${provider.distanceKm.toFixed(1)} km` : null]
    .filter(Boolean)
    .join(' · ');
  const displayName = formatBusinessName(provider.businessName);
  const doing = provider.serviceNames?.join(' · ');

  const trade = tradeFor(...(provider.serviceNames ?? []), provider.description, displayName);
  const rated = typeof provider.rating === 'number' && Number.isFinite(provider.rating) && provider.rating > 0;

  return (
    <Card onPress={onPress} variant="elevated" style={styles.card}>
      <View style={[styles.band, { backgroundColor: trade.color }]}>
        <View style={styles.bigIcon}>
          <trade.icon size={104} color={trade.ink} strokeWidth={1.4} opacity={0.26} />
        </View>
        {onFavorite ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t(isFavorite ? 'providerCard.removeFavorite' : 'providerCard.addFavorite')}
            accessibilityState={{ selected: isFavorite }}
            onPress={onFavorite}
            hitSlop={8}
            style={[styles.favorite, { backgroundColor: colors.surface }]}
          >
            <Heart size={18} color={isFavorite ? colors.danger : colors.textMuted} fill={isFavorite ? colors.danger : 'transparent'} />
          </Pressable>
        ) : null}
      </View>

      <View style={styles.body}>
        <View style={styles.faceRow}>
          <View style={[styles.face, { backgroundColor: colors.surface }]}>
            <Avatar uri={imageUri} name={displayName} size={64} />
          </View>
          <View style={[styles.rating, { backgroundColor: rated ? colors.goldSoft : colors.surfaceAlt }]}>
            {rated ? (
              <RatingRow rating={provider.rating!} count={typeof provider.reviewCount === 'number' ? provider.reviewCount : undefined} />
            ) : (
              <Text style={[typography.caption, { color: colors.textSecondary }]}>{t('core.new')}</Text>
            )}
          </View>
        </View>

        <View style={styles.identity}>
          <View style={styles.nameRow}>
            <Text style={[typography.h3, { color: colors.text }]} numberOfLines={1}>{displayName}</Text>
            {provider.businessVerified ? <BadgeCheck size={18} color={colors.primary} /> : null}
          </View>
          {doing ? (
            <Text style={[typography.small, { color: colors.textSecondary, fontWeight: '600' }]} numberOfLines={2}>{doing}</Text>
          ) : null}
        </View>

        <View style={styles.badges}>
          <VerificationBadge status={provider.verificationStatus} adminVerified={provider.adminVerified} />
          <AvailabilityBadge status={provider.availabilityStatus} />
        </View>

        {provider.description || provider.bio ? (
          <Text style={[typography.small, { color: colors.textSecondary }]} numberOfLines={2}>
            {truncate(provider.description ?? provider.bio ?? '', 140)}
          </Text>
        ) : null}
        <AvailabilityDetails
          nextAvailableLabel={provider.availability?.nextAvailableLabel}
          todayHours={provider.availability?.todayHours}
        />

        <View style={[styles.meta, { borderTopColor: colors.border }]}>
          <View style={styles.price}>
            <Text style={[typography.h3, { color: colors.text }]} numberOfLines={1}>
              {provider.startingPrice == null
                ? t('pricing.discuss')
                : t('pricing.fromAmount', { amount: money(provider.startingPrice, provider.currency) })}
            </Text>
            {locationLabel || provider.servesArea ? (
              <View style={styles.distance}>
                {locationLabel ? <MapPin size={13} color={colors.textMuted} /> : <Shield size={13} color={colors.textMuted} />}
                <Text style={[typography.caption, { color: colors.textMuted }]} numberOfLines={1}>
                  {locationLabel || t('providerCard.servesArea')}
                </Text>
              </View>
            ) : null}
          </View>
          <View style={[styles.go, { backgroundColor: colors.night }]}>
            <ArrowRight size={20} color={colors.gold} />
          </View>
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { padding: 0, gap: 0 },
  // Clipped here, not on the card: clipping the card would cut off its shadow on iPhones.
  band: { height: 76, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, overflow: 'hidden' },
  bigIcon: { position: 'absolute', right: 18, top: -8 },
  favorite: {
    position: 'absolute',
    top: spacing.md,
    right: spacing.md,
    width: 38,
    height: 38,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { padding: spacing.lg, paddingTop: 0, gap: spacing.md },
  faceRow: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: -38 },
  face: { padding: 4, borderRadius: 26 },
  rating: { borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 5 },
  identity: { gap: 2 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  meta: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderTopWidth: 1, paddingTop: spacing.md },
  price: { flex: 1, minWidth: 0, gap: 2 },
  distance: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  go: { width: 44, height: 44, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
});
