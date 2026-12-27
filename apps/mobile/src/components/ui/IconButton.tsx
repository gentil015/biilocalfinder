import { cloneElement, isValidElement, type ReactElement, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Press } from '@/src/components/ui/Press';
import { Text } from '@/src/components/ui/Typography';
import { useTheme } from '@/src/theme/ThemeProvider';
import { borderWidth, radius, spacing } from '@/src/theme/metrics';

interface IconButtonProps {
  icon: ReactNode;
  label: string;
  onPress: () => void;
  variant?: 'surface' | 'ghost' | 'primary';
  tone?: 'default' | 'danger';
  size?: number;
  disabled?: boolean;
  badgeCount?: number;
}

export function IconButton({
  icon,
  label,
  onPress,
  variant = 'surface',
  tone = 'default',
  size = 44,
  disabled = false,
  badgeCount,
}: IconButtonProps) {
  const { colors } = useTheme();
  const background =
    variant === 'primary'
      ? colors.primary
      : variant === 'surface'
        ? colors.surfaceElevated
        : 'transparent';
  const foreground =
    variant === 'primary'
      ? colors.textOnPrimary
      : tone === 'danger'
        ? colors.danger
        : colors.text;
  const iconNode = isValidElement<{ color?: string }>(icon)
    ? cloneElement(icon as ReactElement<{ color?: string }>, {
        color: icon.props.color ?? foreground,
      })
    : icon;

  return (
    <Press
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      hitSlop={6}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.base,
        { width: size, height: size, backgroundColor: background},
        variant === 'surface' ? { borderWidth: borderWidth.thin, borderColor: colors.border } : null,
        disabled && styles.disabled,
      ]}
    >
      {iconNode}
      {typeof badgeCount === 'number' && badgeCount > 0 ? (
        <View style={[styles.badge, { backgroundColor: colors.danger }]}>
          <Text style={[styles.badgeText, { color: colors.white }]}>
            {badgeCount > 9 ? '9+' : badgeCount}
          </Text>
        </View>
      ) : null}
    </Press>
  );
}

const styles = StyleSheet.create({
  base: {
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
  },
  disabled: { opacity: 0.45 },
  badge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xs,
  },
  badgeText: { fontSize: 10, fontWeight: '700' },
});
