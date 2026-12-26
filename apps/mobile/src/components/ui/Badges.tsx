import { useI18n } from '@/src/i18n';
import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/src/components/ui/Typography';
import { Clock, Star } from '@/src/components/icons';
import { useTheme } from '@/src/theme/ThemeProvider';
import { colorForName } from '@/src/theme/trades';
import { radius, spacing } from '@/src/theme/metrics';
import type { AvailabilityStatus, VerificationStatus } from '@/src/types/api';

/** Soft square, not a circle. */
const ROUND = 0.34;

export function Avatar({
  uri,
  name,
  size = 48,
}: {
  uri?: string | null;
  name: string;
  size?: number;
}) {
  const { typography } = useTheme();
  const initials = name
    .split(' ')
    .map((part) => part.charAt(0))
    .slice(0, 2)
    .join('')
    .toUpperCase();

  if (!uri) {
    return (
      <View
        style={[
          styles.avatar,
          { width: size, height: size, borderRadius: size * ROUND, backgroundColor: colorForName(name) },
        ]}
      >
        <Text style={[typography.h3, { color: '#FFFFFF', fontSize: size * 0.36, lineHeight: size * 0.46 }]}>{initials || 'BII'}</Text>
      </View>
    );
  }
  return (
    <Image
      source={{ uri }}
      style={[{ width: size, height: size, borderRadius: size * ROUND }, styles.avatar]}
      contentFit="cover"
      cachePolicy="memory-disk"
    />
  );
}

export function Badge({
  label,
  tone = 'neutral',
}: {
  label: string;
  tone?: 'neutral' | 'success' | 'warning' | 'danger' | 'accent';
}) {
  const { colors, typography } = useTheme();
  const background = {
    neutral: colors.surfaceAlt,
    success: colors.successSoft,
    warning: colors.warningSoft,
    danger: colors.dangerSoft,
    accent: colors.goldSoft,
  }[tone];
  const foreground = {
    neutral: colors.textSecondary,
    success: colors.success,
    warning: colors.warning,
    danger: colors.danger,
    accent: colors.text,
  }[tone];
  return (
    <View style={[styles.badge, { backgroundColor: background }]}>
      <Text style={[typography.caption, { color: foreground, fontWeight: '700' }]}>{label}</Text>
    </View>
  );
}

export function VerificationBadge({
  status,
  adminVerified,
}: {
  status: VerificationStatus;
  adminVerified?: boolean;
}) {
  const { t } = useI18n();
  const label: Record<VerificationStatus, string> = {
    UNVERIFIED: t('verification.notVerified'),
    PENDING: t('verification.pending'),
    VERIFIED: t('verification.verified'),
    REJECTED: t('verification.rejected'),
    SUSPENDED: t('verification.suspended'),
    EXPIRED: t('verification.expired'),
  };
  const tone =
    status === 'VERIFIED'
      ? 'success'
      : status === 'PENDING'
        ? 'warning'
        : status === 'UNVERIFIED'
          ? 'neutral'
          : 'danger';
  // Admin-granted badge is shown alongside the normal verification state,
  // never merged into it. Revoking it cannot change the label above.
  return (
    <View style={styles.verificationBadges}>
      <Badge label={label[status] ?? label.UNVERIFIED} tone={tone} />
      {adminVerified ? <Badge label={t("ui.admin-verified")} tone="accent" /> : null}
    </View>
  );
}

export function AvailabilityBadge({ status }: { status: AvailabilityStatus }) {
  const { t } = useI18n();
  const label: Record<AvailabilityStatus, string> = {
    AVAILABLE: t('ui.available'),
    BUSY: t('ui.busy'),
    UNAVAILABLE: t('ui.unavailable'),
  };
  const tone = status === 'AVAILABLE' ? 'success' : status === 'BUSY' ? 'warning' : 'neutral';
  return <Badge label={label[status] ?? label.AVAILABLE} tone={tone} />;
}

export function AvailabilityDetails({
  nextAvailableLabel,
  todayHours,
}: {
  nextAvailableLabel?: string | null;
  todayHours?: string | null;
}) {
  const { t } = useI18n();
  const { colors, typography } = useTheme();
  const lines = [nextAvailableLabel, todayHours ? t('availability.today', { hours: todayHours }) : null].filter(Boolean);
  if (!lines.length) {
    return <Text style={[typography.caption, { color: colors.textMuted }]}>{t('availability.notShared')}</Text>;
  }
  return (
    <View style={styles.row}>
      <Clock size={13} color={colors.textMuted} />
      <Text style={[typography.caption, { color: colors.textMuted, flex: 1 }]} numberOfLines={2}>
        {lines.join(' · ')}
      </Text>
    </View>
  );
}

export function RatingRow({ rating, count }: { rating: number | string; count?: number }) {
  const { colors, typography } = useTheme();
  const value = typeof rating === 'number' ? rating : Number(rating) || 0;
  return (
    <View style={styles.row}>
      <Star size={14} color={colors.gold} fill={colors.gold} />
      <Text style={[typography.small, { color: colors.text, fontWeight: '700' }]}>{value.toFixed(1)}</Text>
      {typeof count === 'number' ? (
        <Text style={[typography.caption, { color: colors.textMuted }]}>({count})</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: { alignItems: 'center', justifyContent: 'center' },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: radius.pill,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  verificationBadges: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.xs },
});
