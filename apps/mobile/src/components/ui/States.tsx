import { useI18n } from '@/src/i18n';
import type { ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Text } from '@/src/components/ui/Typography';
import { useTheme } from '@/src/theme/ThemeProvider';
import { radius, spacing, typography } from '@/src/theme/metrics';
import { Button } from './Button';

export function EmptyState({
  icon,
  title,
  message,
  actionLabel,
  onAction,
}: {
  icon?: ReactNode;
  title: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const { colors } = useTheme();
  return (
    <View style={[styles.container, { borderColor: colors.border }]}>
      <View accessible accessibilityRole="text" accessibilityLabel={`${title}. ${message}`} style={styles.messageGroup}>
        {icon}
        <Text style={[typography.h3, { color: colors.text, textAlign: 'center' }]}>{title}</Text>
        <Text style={[typography.small, { color: colors.textMuted, textAlign: 'center' }]}>{message}</Text>
      </View>
      {actionLabel && onAction ? (
        <Button label={actionLabel} onPress={onAction} variant="secondary" />
      ) : null}
    </View>
  );
}

export function LoadingState({ label }: { label?: string }) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const text = label ?? t('common.loading');
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={text} style={[styles.loading, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <ActivityIndicator color={colors.primary} />
      <Text style={[typography.small, { color: colors.textSecondary }]}>{text}</Text>
    </View>
  );
}

export function ErrorState({
  message,
  onRetry,
  title,
}: {
  message: string;
  onRetry?: () => void;
  title?: string;
}) {
  const { t } = useI18n();
  const heading = title ?? t('errors.somethingWentWrong');
  const { colors } = useTheme();
  return (
    <View style={[styles.container, { borderColor: colors.border }]}>
      <View accessible accessibilityRole="alert" accessibilityLabel={`${heading}. ${message}`} style={styles.messageGroup}>
        <Text style={[typography.h3, { color: colors.danger, textAlign: 'center' }]}>{heading}</Text>
        <Text style={[typography.small, { color: colors.textMuted, textAlign: 'center' }]}>{message}</Text>
      </View>
      {onRetry ? <Button label={t("common.retry")} onPress={onRetry} variant="secondary" /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: spacing.xl,
    borderRadius: radius.lg,
    borderWidth: 1,
    gap: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  messageGroup: {
    alignItems: 'center',
    gap: spacing.md,
  },
  loading: {
    minHeight: 120,
    padding: spacing.xl,
    borderRadius: radius.lg,
    borderWidth: 1,
    gap: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
