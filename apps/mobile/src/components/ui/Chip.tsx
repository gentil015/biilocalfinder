import type { ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import { Press } from '@/src/components/ui/Press';
import { Text } from '@/src/components/ui/Typography';
import { useTheme } from '@/src/theme/ThemeProvider';
import { hit, radius, spacing, typography } from '@/src/theme/metrics';

interface ChipProps {
  label: string;
  /** Read aloud instead of the label when the label alone is unclear. */
  accessibilityLabel?: string;
  selected?: boolean;
  onPress: () => void;
  icon?: ReactNode;
  disabled?: boolean;
  tone?: 'primary' | 'neutral';
}

export function Chip({
  label,
  accessibilityLabel,
  selected = false,
  onPress,
  icon,
  disabled = false,
  tone = 'primary',
}: ChipProps) {
  const { colors } = useTheme();
  const background = selected
    ? tone === 'primary'
      ? colors.night
      : colors.primarySoft
    : colors.surface;
  const foreground = selected
    ? tone === 'primary'
      ? colors.white
      : colors.primaryDark
    : colors.textSecondary;

  return (
    <Press
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.chip,
        { backgroundColor: background, borderColor: selected ? background : colors.border },
        disabled && styles.disabled,
      ]}
    >
      {icon}
      <Text style={[typography.small, { color: foreground, fontWeight: '600' }]}>{label}</Text>
    </Press>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: hit.min,
    paddingHorizontal: spacing.lg,
    borderWidth: 1,
    paddingVertical: spacing.sm,
    borderRadius: radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  disabled: { opacity: 0.5 },
});
