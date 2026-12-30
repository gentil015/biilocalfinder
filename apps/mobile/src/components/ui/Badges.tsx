import { useI18n } from '@/src/i18n';
import { Photo } from '@/src/components/ui/Photo';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/src/components/ui/Typography';
import { Clock, Star } from '@/src/components/icons';
import { useTheme } from '@/src/theme/ThemeProvider';
import { colorForName } from '@/src/theme/trades';
import { radius, spacing } from '@/src/theme/metrics';
import type { AvailabilityStatus, AvailabilitySummary, VerificationStatus } from '@/src/types/api';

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
  const [failed, setFailed] = useState<string | null>(null);
  const initials = name
    .split(' ')
    .map((part) => part.charAt(0))
    .slice(0, 2)
    .join('')
    .toUpperCase();

  if (!uri || failed === uri) {
    return (
      <View
        style={[
          styles.avatar,
          { width: size, height: size, borderRadius: size / 2, backgroundColor: colorForName(name) },
        ]}
      >
        <Text style={[typography.h3, { color: '#FFFFFF', fontSize: size * 0.36, lineHeight: size * 0.46 }]}>{initials || 'BII'}</Text>
      </View>
    );
  }
  return (
    <Photo
      uri={uri}
      width={160}
      onError={() => setFailed(uri)}
      style={[{ width: size, height: size, borderRadius: size / 2 }, styles.avatar]}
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

/** Paused, or no free day soon. A provider who shared no hours is not closed: the client can ask. */
const isClosed = (availability?: AvailabilitySummary | null) =>
  Boolean(availability && (availability.paused || (availability.hoursShared && !availability.nextAvailableDate)));

/** When the provider is free, in the reader's language; null when there is nothing to say. */
export function useAvailabilityText() {
  const { t, date } = useI18n();
  return (availability?: AvailabilitySummary | null): string | null => {
    if (!availability || isClosed(availability)) return null;
    if (!availability.nextAvailableDate) return t('availability.ask');
    if (availability.availableToday) return t('core.availableToday');
    if (availability.availableTomorrow) return t('core.availableTomorrow');
    return `${t('core.nextAvailable')}: ${date(availability.nextAvailableDate, { day: 'numeric', month: 'short' })}`;
  };
}

/** One answer from both the provider's own switch and their hours, so a card never says two things. */
export function AvailabilityBadge({ status, availability }: { status: AvailabilityStatus; availability?: AvailabilitySummary | null }) {
  const { t } = useI18n();
  const shown = isClosed(availability) ? 'UNAVAILABLE' : status;
  const label: Record<AvailabilityStatus, string> = {
    AVAILABLE: t('ui.available'),
    BUSY: t('ui.busy'),
    UNAVAILABLE: t('ui.unavailable'),
  };
  const tone = shown === 'AVAILABLE' ? 'success' : shown === 'BUSY' ? 'warning' : 'neutral';
  return <Badge label={label[shown] ?? label.AVAILABLE} tone={tone} />;
}

export function AvailabilityDetails({ availability }: { availability?: AvailabilitySummary | null }) {
  const { colors, typography } = useTheme();
  const text = useAvailabilityText()(availability);
  if (!text) return null;
  return (
    <View style={styles.row}>
      <Clock size={13} color={colors.textMuted} />
      <Text style={[typography.caption, { color: colors.textMuted, flex: 1 }]} numberOfLines={2}>
        {availability?.todayHours ? `${text} · ${availability.todayHours}` : text}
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
