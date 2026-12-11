import type { ReactNode } from 'react';
import { CalendarDays, ChevronRight, MapPin } from '@/src/components/icons';
import { Image } from 'expo-image';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/src/components/ui/Typography';
import { Avatar, Badge } from '@/src/components/ui/Badges';
import { categoryImageForText } from '@/src/constants/marketplace';
import { useStatusLabels } from '@/src/i18n/status';
import { useI18n } from '@/src/i18n';
import { useTheme } from '@/src/theme/ThemeProvider';
import { borderWidth, radius, spacing, typography } from '@/src/theme/metrics';
import type { ServiceRequestItem, ServiceRequestStatus } from '@/src/types/api';
import { formatAddress, formatDate, formatDisplayName, formatServiceTitle, truncate } from '@/src/utils/format';

type BadgeTone = 'neutral' | 'success' | 'warning' | 'danger' | 'accent';

function requestTone(status: ServiceRequestStatus): BadgeTone {
  if (status === 'ACCEPTED' || status === 'BOOKED') return 'success';
  if (status === 'QUOTED' || status === 'NEGOTIATING') return 'accent';
  if (status === 'CANCELLED' || status === 'EXPIRED') return 'danger';
  return 'warning';
}

/**
 * Provider-facing request card. It mirrors the customer MarketplaceRequestCard
 * so both sides of the marketplace share the same visual rhythm: artwork,
 * status badge, short description, meta pills and a single clear action.
 */
export function RequestCard({
  request,
  onPress,
  action,
}: {
  request: ServiceRequestItem;
  onPress: () => void;
  action?: ReactNode;
}) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const statusLabels = useStatusLabels();
  const serviceName = formatServiceTitle(request.service?.name ?? request.serviceOffering?.title ?? t('request.noService'));
  const description = request.description?.trim() || request.additionalNotes?.trim() || t('request.noDescription');
  const location = formatAddress(request.location?.label ?? request.location?.city ?? request.locationNote ?? t('request.noLocation'));
  const date = request.preferredDate ? formatDate(request.preferredDate) : t('request.noDate');
  const clientName = request.client
    ? formatDisplayName(`${request.client.firstName ?? ''} ${request.client.lastName ?? ''}`.trim())
    : '';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${t('request.open')}: ${serviceName}`}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: colors.surface, borderColor: colors.border },
        pressed && styles.pressed,
      ]}
    >
      <View style={styles.top}>
        <Image
          source={categoryImageForText(`${serviceName} ${description}`)}
          style={styles.thumb}
          contentFit="cover"
          cachePolicy="memory-disk"
          transition={150}
        />
        <View style={styles.heading}>
          <View style={styles.titleRow}>
            <Text style={[typography.bodyStrong, { color: colors.text, flex: 1 }]} numberOfLines={2}>
              {serviceName}
            </Text>
            <Badge label={statusLabels.request(request.status)} tone={requestTone(request.status)} />
          </View>
          <Text style={[typography.caption, { color: colors.textMuted }]} numberOfLines={2}>
            {truncate(description, 110)}
          </Text>
        </View>
      </View>

      {clientName ? (
        <View style={styles.clientRow}>
          <Avatar uri={request.client?.avatarUrl} name={clientName} size={22} />
          <Text style={[typography.caption, { color: colors.textSecondary }]} numberOfLines={1}>
            {clientName}
          </Text>
        </View>
      ) : null}

      <View style={styles.metaRow}>
        <View style={[styles.meta, { backgroundColor: colors.surfaceAlt }]}>
          <CalendarDays size={14} color={colors.textMuted} />
          <Text style={[typography.caption, { color: colors.textSecondary }]} numberOfLines={1}>
            {date}
          </Text>
        </View>
        <View style={[styles.meta, styles.location, { backgroundColor: colors.surfaceAlt }]}>
          <MapPin size={14} color={colors.textMuted} />
          <Text style={[typography.caption, { color: colors.textSecondary }]} numberOfLines={1}>
            {location}
          </Text>
        </View>
      </View>

      {action ? (
        <View style={[styles.action, { borderTopColor: colors.border }]}>{action}</View>
      ) : (
        <View style={[styles.footer, { borderTopColor: colors.border }]}>
          <Text style={[typography.caption, { color: colors.primaryDark, fontWeight: '700' }]}>
            {t('request.open')}
          </Text>
          <ChevronRight size={17} color={colors.primary} />
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.xl,
    borderWidth: borderWidth.thin,
    padding: spacing.md,
    gap: spacing.md,
  },
  pressed: { opacity: 0.88 },
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  thumb: { width: 68, height: 68, borderRadius: radius.lg },
  heading: { flex: 1, gap: spacing.xs, minWidth: 0 },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  clientRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  metaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexShrink: 1,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
  },
  location: { flexShrink: 1 },
  action: { gap: spacing.xs, borderTopWidth: 1, paddingTop: spacing.sm },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 2,
    borderTopWidth: 1,
    paddingTop: spacing.sm,
  },
});
