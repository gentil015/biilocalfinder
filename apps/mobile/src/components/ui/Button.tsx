import { ActivityIndicator, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Text } from '@/src/components/ui/Typography';
import { cloneElement, isValidElement, type ReactElement, type ReactNode } from 'react';
import { Press } from '@/src/components/ui/Press';
import { useTheme } from '@/src/theme/ThemeProvider';
import { hit, radius, spacing, typography } from '@/src/theme/metrics';

interface ButtonProps {
  label: string;
  /** Read aloud instead of the label when several buttons say the same. */
  accessibilityLabel?: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'white';
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  icon?: ReactNode;
  /** Puts the icon after the words, as for an arrow. */
  iconAfter?: boolean;
  size?: 'sm' | 'md';
  style?: StyleProp<ViewStyle>;
}

export function Button({
  label,
  accessibilityLabel = label,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  fullWidth = false,
  icon,
  iconAfter = false,
  size = 'md',
  style,
}: ButtonProps) {
  const { colors } = useTheme();
  const isDisabled = disabled || loading;

  const [background, foreground] = {
    primary: [colors.primary, colors.textOnPrimary],
    secondary: [colors.primarySoft, colors.primaryDark],
    danger: [colors.dangerSoft, colors.danger],
    ghost: ['transparent', colors.primaryDark],
    // On a photo.
    white: ['#FFFFFF', '#17181A'],
  }[variant];
  const tinted = isValidElement<{ color?: string }>(icon)
    ? cloneElement(icon as ReactElement<{ color?: string }>, { color: icon.props.color ?? foreground })
    : icon;

  return (
    <Press
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: isDisabled, busy: loading }}
      disabled={isDisabled}
      onPress={onPress}
      style={[
        styles.base,
        size === 'sm' && styles.small,
        fullWidth && styles.fullWidth,
        { backgroundColor: background },
        isDisabled && !loading && styles.disabled,
        style,
      ]}
    >
      <View style={[styles.content, loading && styles.hiddenContent]}>
        {iconAfter ? null : tinted}
        <Text style={[typography.button, { color: foreground, textAlign: 'center' }]}>{label}</Text>
        {iconAfter ? tinted : null}
      </View>
      {loading ? (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator color={foreground} size="small" />
        </View>
      ) : null}
    </Press>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 56,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  small: { minHeight: hit.min, paddingHorizontal: spacing.lg },
  fullWidth: { width: '100%' },
  disabled: { opacity: 0.45 },
  content: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  hiddenContent: { opacity: 0 },
  loadingOverlay: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
});
