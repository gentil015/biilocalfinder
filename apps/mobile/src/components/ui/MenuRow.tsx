import { cloneElement, isValidElement, type ReactElement, type ReactNode } from 'react';
import { ChevronRight } from '@/src/components/icons';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/src/components/ui/Typography';
import { useTheme } from '@/src/theme/ThemeProvider';
import { radius, spacing, typography } from '@/src/theme/metrics';

interface MenuRowProps {
  icon: ReactNode;
  label: string;
  onPress: () => void;
  value?: string;
  destructive?: boolean;
}

export function MenuRow({ icon, label, onPress, value, destructive = false }: MenuRowProps) {
  const { colors } = useTheme();
  const tile = isValidElement<{ color?: string; size?: number }>(icon)
    ? cloneElement(icon as ReactElement<{ color?: string; size?: number }>, { color: destructive ? colors.danger : colors.text, size: 19 })
    : icon;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityValue={value ? { text: value } : undefined}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surfaceAlt }]}
    >
      <View style={styles.leading}>
        <View style={[styles.tile, { backgroundColor: destructive ? colors.dangerSoft : colors.background }]}>{tile}</View>
        <Text style={[typography.bodyStrong, { color: destructive ? colors.danger : colors.text, flex: 1 }]}>
          {label}
        </Text>
      </View>
      {value ? (
        <Text numberOfLines={1} style={[typography.small, { color: colors.textMuted, maxWidth: 140 }]}>
          {value}
        </Text>
      ) : null}
      <ChevronRight size={18} color={destructive ? colors.danger : colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    minHeight: 60,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  leading: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  tile: { width: 40, height: 40, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
});
