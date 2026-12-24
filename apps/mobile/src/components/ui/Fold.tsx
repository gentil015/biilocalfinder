import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { ChevronDown, ChevronUp } from '@/src/components/icons';
import { Text } from '@/src/components/ui/Typography';
import { useTheme } from '@/src/theme/ThemeProvider';
import { hit, spacing, typography } from '@/src/theme/metrics';

/** A heading that opens to show details most people do not need. */
export function Fold({ title, children }: { title: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const { colors } = useTheme();
  const Icon = open ? ChevronUp : ChevronDown;
  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={title}
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((value) => !value)}
        style={styles.heading}
      >
        <Text style={[typography.bodyStrong, styles.fill, { color: colors.text }]}>{title}</Text>
        <Icon size={18} color={colors.textMuted} />
      </Pressable>
      {open ? <View style={styles.body}>{children}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  heading: { minHeight: hit.min, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  fill: { flex: 1 },
  body: { gap: spacing.md, paddingBottom: spacing.md },
});
