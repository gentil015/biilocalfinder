import { useI18n } from '@/src/i18n';
import { cloneElement, isValidElement, type ReactElement, type ReactNode } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Text } from '@/src/components/ui/Typography';
import { useTheme } from '@/src/theme/ThemeProvider';
import { radius, spacing, typography } from '@/src/theme/metrics';
import { SkyScene } from '@/src/components/layout/SkyScene';
import { Button } from './Button';

const tint = (icon: ReactNode, color: string) =>
  isValidElement(icon) ? cloneElement(icon as ReactElement<{ color?: string }>, { color }) : icon;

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
    <View style={[styles.container, { backgroundColor: colors.surface }]}>
      <View style={styles.scene}>
        <SkyScene hills={78} sun={46} />
      </View>
      {icon ? <View style={[styles.icon, { backgroundColor: colors.night, borderColor: colors.surface }]}>{tint(icon, colors.gold)}</View> : null}
      <View accessible accessibilityRole="text" accessibilityLabel={`${title}. ${message}`} style={styles.messageGroup}>
        <Text style={[typography.h2, { color: colors.text, textAlign: 'center' }]}>{title}</Text>
        <Text style={[typography.body, { color: colors.textMuted, textAlign: 'center' }]}>{message}</Text>
      </View>
      {actionLabel && onAction ? (
        <Button label={actionLabel} onPress={onAction} />
      ) : null}
    </View>
  );
}

export function LoadingState({ label }: { label?: string }) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const text = label ?? t('common.loading');
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={text} style={[styles.loading, { backgroundColor: colors.surface}]}>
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
    <View style={[styles.container, styles.plain, { backgroundColor: colors.surface }]}>
      <View accessible accessibilityRole="alert" accessibilityLabel={`${heading}. ${message}`} style={styles.messageGroup}>
        <Text style={[typography.h2, { color: colors.danger, textAlign: 'center' }]}>{heading}</Text>
        <Text style={[typography.body, { color: colors.textMuted, textAlign: 'center' }]}>{message}</Text>
      </View>
      {onRetry ? <Button label={t("common.retry")} onPress={onRetry} variant="secondary" /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: spacing.xl,
    borderRadius: radius.xl,
    overflow: 'hidden',
    gap: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // The hills fill the top of an empty page.
  scene: { alignSelf: 'stretch', height: 132, marginTop: -spacing.xl, marginHorizontal: -spacing.xl, marginBottom: spacing.sm },
  icon: {
    width: 62,
    height: 62,
    borderRadius: 22,
    borderWidth: 4,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -48,
  },
  plain: { paddingVertical: spacing.xxl },
  messageGroup: {
    alignItems: 'center',
    gap: spacing.sm,
  },
  loading: {
    minHeight: 120,
    padding: spacing.xl,
    borderRadius: radius.lg,
    gap: spacing.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
