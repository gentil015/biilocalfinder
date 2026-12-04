import type { ReactNode } from 'react';
import { CalendarDays, MapPin } from '@/src/components/icons';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/src/components/ui/Typography';
import { Card } from '@/src/components/ui/Card';
import { useI18n } from '@/src/i18n';
import { useTheme } from '@/src/theme/ThemeProvider';
import { spacing, typography } from '@/src/theme/metrics';
import type { ServiceRequestItem } from '@/src/types/api';
import { formatAddress, formatDate, formatServiceTitle, truncate } from '@/src/utils/format';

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
  const serviceName = formatServiceTitle(request.service?.name ?? request.serviceOffering?.title ?? t('request.noService'));
  const location = formatAddress(request.location?.label ?? request.location?.city ?? request.locationNote ?? t('request.noLocation'));
  const date = request.preferredDate ? formatDate(request.preferredDate) : t('request.noDate');
  const description = request.description?.trim() || request.additionalNotes?.trim() || t('request.noDescription');

  return (
    <View style={styles.wrapper}>
      <Card onPress={onPress} accessibilityLabel={`${t('request.open')}: ${serviceName}`}>
        <View style={styles.detail}>
          <Text style={[typography.caption, { color: colors.textMuted }]}>{t('request.service')}</Text>
          <Text style={[typography.h3, { color: colors.text }]} numberOfLines={2}>
            {serviceName}
          </Text>
        </View>
        <View style={styles.detail}>
          <Text style={[typography.caption, { color: colors.textMuted }]}>{t('request.description')}</Text>
          <Text style={[typography.small, { color: colors.textSecondary }]} numberOfLines={3}>
            {truncate(description, 140)}
          </Text>
        </View>
        <View style={styles.meta}>
          <View style={styles.metaItem}>
            <CalendarDays size={14} color={colors.textMuted} />
            <Text style={[typography.caption, { color: colors.textSecondary }]}>
              {t('request.date')}: {date}
            </Text>
          </View>
          <View style={styles.metaItem}>
            <MapPin size={14} color={colors.textMuted} />
            <Text style={[typography.caption, { color: colors.textSecondary }]} numberOfLines={1}>
              {t('request.location')}: {location}
            </Text>
          </View>
        </View>
      </Card>
      {action ? <View style={styles.actions}>{action}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: spacing.sm },
  detail: { gap: 2 },
  meta: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm, flexWrap: 'wrap' },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 5, maxWidth: '100%' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
