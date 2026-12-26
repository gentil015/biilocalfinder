import { createContext, useContext, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type ScrollViewProps, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '@/src/theme/ThemeProvider';
import { spacing } from '@/src/theme/metrics';
import { skyAt } from '@/src/theme/sky';

/** Room to leave at the end of a tab screen, so the floating tab bar covers nothing. */
export const DockSpace = createContext(0);

interface ScreenProps {
  children: ReactNode;
  scroll?: boolean;
  padded?: boolean;
  /** The screen starts with a `SkyHero`: the strip behind the clock takes the colour of the sky. */
  sky?: boolean;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  edges?: ('top' | 'right' | 'bottom' | 'left')[];
  refreshControl?: ScrollViewProps['refreshControl'];
}

export function Screen({
  children,
  scroll = true,
  padded = true,
  sky = false,
  style,
  contentStyle,
  edges = ['top'],
  refreshControl,
}: ScreenProps) {
  const { colors } = useTheme();
  const dock = useContext(DockSpace);
  const skyTop = sky ? skyAt(new Date()).colors[0] : null;
  const content = (
    <View style={[padded && styles.padded, contentStyle]}>{children}</View>
  );

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: skyTop ?? colors.background }, style]} edges={edges}>
      {scroll ? (
        <ScrollView
          style={[styles.fill, { backgroundColor: colors.background }]}
          contentContainerStyle={[styles.scrollContent, { paddingBottom: dock }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          refreshControl={refreshControl}
        >
          {skyTop ? <View style={[styles.above, { backgroundColor: skyTop }]} /> : null}
          {content}
        </ScrollView>
      ) : (
        <View style={[styles.fill, { backgroundColor: colors.background }]}>{content}</View>
      )}
    </SafeAreaView>
  );
}

const ABOVE = 600;

const styles = StyleSheet.create({
  root: { flex: 1 },
  fill: { flex: 1 },
  scrollContent: { flexGrow: 1 },
  // Seen only when an iPhone pulls the page down past its top.
  above: { position: 'absolute', top: -ABOVE, left: 0, right: 0, height: ABOVE },
  padded: { paddingHorizontal: spacing.lg, paddingVertical: spacing.lg },
});
