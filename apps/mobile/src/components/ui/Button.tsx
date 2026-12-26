import { ActivityIndicator, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Text } from '@/src/components/ui/Typography';
import { cloneElement, isValidElement, type ReactElement, type ReactNode } from 'react';
import { Press } from '@/src/components/ui/Press';
import { useTheme } from '@/src/theme/ThemeProvider';
import { hit, radius, spacing, typography } from '@/src/theme/metrics';

interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'sun' | 'glass';
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  icon?: ReactNode;
  size?: 'sm' | 'md';
  style?: StyleProp<ViewStyle>;
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  fullWidth = false,
  icon,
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
    // The main action on a dark sky.
    sun: [colors.gold, colors.onSun],
    glass: ['rgba(255,255,255,0.18)', colors.white],
  }[variant];
  const tinted = isValidElement<{ color?: string }>(icon)
    ? cloneElement(icon as ReactElement<{ color?: string }>, { color: icon.props.color ?? foreground })
    : icon;

  return (
    <Press
      accessibilityRole="button"
      accessibilityLabel={label}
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
        {tinted}
        <Text style={[typography.button, { color: foreground, textAlign: 'center' }]}>{label}</Text>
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
    minHeight: 54,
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
