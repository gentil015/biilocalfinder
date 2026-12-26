import type { ReactNode } from 'react';
import { StyleSheet, View, type AccessibilityProps, type StyleProp, type ViewStyle } from 'react-native';
import { Press } from '@/src/components/ui/Press';
import { Text } from '@/src/components/ui/Typography';
import { useTheme } from '@/src/theme/ThemeProvider';
import { radius, spacing, typography } from '@/src/theme/metrics';
import { elevation } from '@/src/theme/elevation';

export function Card({
  children,
  style,
  onPress,
  onLongPress,
  variant = 'default',
  accessibilityLabel,
  accessibilityState,
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  onPress?: () => void;
  onLongPress?: () => void;
  variant?: 'default' | 'elevated' | 'muted' | 'flat';
  accessibilityLabel?: AccessibilityProps['accessibilityLabel'];
  accessibilityState?: AccessibilityProps['accessibilityState'];
}) {
  const { colors } = useTheme();
  const background =
    variant === 'muted' ? colors.surfaceAlt : variant === 'elevated' ? colors.surfaceElevated : colors.surface;
  const cardStyle = [
    styles.card,
    { backgroundColor: background, borderColor: colors.border },
    (variant === 'default' || variant === 'elevated') && elevation.subtle,
    style,
  ];
  if (onPress) {
    return (
      <Press
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityState={accessibilityState}
        onPress={onPress}
        onLongPress={onLongPress}
        style={cardStyle}
      >
        {children}
      </Press>
    );
  }
  return (
    <View accessibilityLabel={accessibilityLabel} accessibilityState={accessibilityState} style={cardStyle}>
      {children}
    </View>
  );
}

export function SectionHeader({
  title,
  action,
  subtitle,
}: {
  title: string;
  action?: ReactNode;
  subtitle?: string;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.header}>
      <View style={styles.headerText}>
        <Text style={[typography.h2, { color: colors.text }]} accessibilityRole="header">{title}</Text>
        {subtitle ? <Text style={[typography.small, { color: colors.textMuted }]}>{subtitle}</Text> : null}
      </View>
      {action}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  headerText: { flexShrink: 1, gap: spacing.xs },
});
