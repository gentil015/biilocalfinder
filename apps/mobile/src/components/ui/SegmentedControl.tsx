import { ScrollView, StyleSheet, View } from 'react-native';
import { Press } from '@/src/components/ui/Press';
import { Text } from '@/src/components/ui/Typography';
import { useTheme } from '@/src/theme/ThemeProvider';
import { hit, radius, spacing, typography } from '@/src/theme/metrics';

export interface SegmentOption<T extends string> {
  label: string;
  value: T;
  count?: number;
}

interface SegmentedControlProps<T extends string> {
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
}: SegmentedControlProps<T>) {
  const { colors } = useTheme();

  // More than three words do not fit side by side on a phone, so they slide.
  const slides = options.length > 3;
  const items = options.map((option) => {
    const selected = option.value === value;
    return (
      <Press
        key={option.value}
        accessibilityRole="tab"
        accessibilityLabel={option.label}
        accessibilityState={{ selected }}
        onPress={() => onChange(option.value)}
        style={[styles.segment, slides ? styles.sliding : styles.sharing, selected && { backgroundColor: colors.night }]}
      >
        <Text
          numberOfLines={1}
          style={[typography.small, { color: selected ? colors.white : colors.textSecondary, fontWeight: '600' }]}
        >
          {option.label}
          {typeof option.count === 'number' ? ` · ${option.count}` : ''}
        </Text>
      </Press>
    );
  });

  if (slides) {
    return (
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        accessibilityRole="tablist"
        style={[styles.track, { backgroundColor: colors.surfaceMuted }]}
        contentContainerStyle={styles.container}
      >
        {items}
      </ScrollView>
    );
  }
  return (
    <View style={[styles.track, styles.container, { backgroundColor: colors.surfaceMuted }]} accessibilityRole="tablist">
      {items}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { borderRadius: radius.pill, flexGrow: 0 },
  container: { flexDirection: 'row', padding: spacing.xs, gap: spacing.xs },
  segment: {
    minHeight: hit.min,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
  },
  sharing: { flex: 1, paddingHorizontal: spacing.sm },
  sliding: { paddingHorizontal: spacing.lg },
});
