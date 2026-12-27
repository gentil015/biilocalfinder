import { StyleSheet, View } from 'react-native';
import { ArrowRight, BadgeCheck, Star } from '@/src/components/icons';
import { TradePicture } from '@/src/components/domain/TradeTile';
import { useMoneyLabel } from '@/src/components/domain/Pricing';
import { Avatar } from '@/src/components/ui/Badges';
import { Press } from '@/src/components/ui/Press';
import { Text } from '@/src/components/ui/Typography';
import { useI18n } from '@/src/i18n';
import { useTheme } from '@/src/theme/ThemeProvider';
import { radius, spacing, typography } from '@/src/theme/metrics';
import type { ProviderDetail } from '@/src/types/api';
import { formatBusinessName } from '@/src/utils/format';

/** A provider as a small product card, two beside each other. */
export function ProviderTile({ provider, width, onPress }: { provider: ProviderDetail; width: number; onPress: () => void }) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const money = useMoneyLabel();
  const name = formatBusinessName(provider.businessName);
  const doing = provider.serviceNames?.join(' · ');
  const price =
    provider.startingPrice == null ? t('pricing.discuss') : t('pricing.fromAmount', { amount: money(provider.startingPrice, provider.currency) });
  const rating = Number(provider.rating) > 0 ? Number(provider.rating).toFixed(1) : null;

  return (
    <Press
      accessibilityRole="button"
      accessibilityLabel={[name, doing, rating ? `★ ${rating}` : t('core.new'), price].filter(Boolean).join('. ')}
      onPress={onPress}
      style={[styles.tile, { width }]}
    >
      <View style={[styles.picture, { height: width, backgroundColor: colors.surface }]}>
        <TradePicture of={[...(provider.serviceNames ?? []), provider.description, name]} size={width} />
        <View style={[styles.rating, { backgroundColor: colors.surfaceElevated }]}>
          {rating ? <Star size={13} color={colors.gold} fill={colors.gold} /> : null}
          <Text style={[typography.caption, { color: colors.text, fontWeight: '700' }]}>{rating ?? t('core.new')}</Text>
        </View>
        {provider.businessVerified ? (
          <View style={[styles.verified, { backgroundColor: colors.surfaceElevated }]}>
            <BadgeCheck size={17} color={colors.success} />
          </View>
        ) : null}
        <View style={[styles.face, { backgroundColor: colors.surfaceElevated }]}>
          <Avatar uri={provider.logoUrl ?? provider.avatarUrl} name={name} size={38} />
        </View>
      </View>
      <View style={styles.words}>
        <Text style={[typography.bodyStrong, { color: colors.text }]} numberOfLines={1}>{name}</Text>
        {doing ? <Text style={[typography.caption, { color: colors.textMuted }]} numberOfLines={1}>{doing}</Text> : null}
        <View style={styles.row}>
          <Text style={[typography.small, styles.price, { color: colors.text, fontWeight: '700' }]} numberOfLines={2}>{price}</Text>
          <View style={[styles.go, { backgroundColor: colors.night }]}>
            <ArrowRight size={16} color={colors.white} />
          </View>
        </View>
      </View>
    </Press>
  );
}

const styles = StyleSheet.create({
  tile: { gap: spacing.sm + 2 },
  picture: { borderRadius: radius.xl, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  rating: {
    position: 'absolute',
    top: 10,
    left: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  verified: { position: 'absolute', top: 10, right: 10, width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  face: { position: 'absolute', left: 10, bottom: 10, padding: 3, borderRadius: radius.pill },
  words: { gap: 1, paddingHorizontal: 2 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  price: { flex: 1, minWidth: 0 },
  go: { width: 34, height: 34, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
});
