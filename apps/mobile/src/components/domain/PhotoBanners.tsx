import { Image } from 'expo-image';
import { useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { ArrowRight } from '@/src/components/icons';
import { Button } from '@/src/components/ui/Button';
import { Text } from '@/src/components/ui/Typography';
import { useTheme } from '@/src/theme/ThemeProvider';
import { layout, radius, spacing, typography } from '@/src/theme/metrics';

export interface PhotoBanner {
  key: string;
  image: number;
  /** A small label on glass. */
  tag?: { icon: ReactNode; label: string };
  title: string;
  body?: string;
  action: string;
  onPress: () => void;
}

/** Big pictures that slide sideways, with dots below. */
export function PhotoBanners({ items }: { items: PhotoBanner[] }) {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const [page, setPage] = useState(0);
  const slide = Math.min(width, layout.maxContentWidth) - spacing.lg * 2;
  const step = slide + spacing.md;

  return (
    <View style={styles.root}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        snapToInterval={step}
        decelerationRate="fast"
        scrollEventThrottle={32}
        onScroll={(event) => setPage(Math.min(items.length - 1, Math.max(0, Math.round(event.nativeEvent.contentOffset.x / step))))}
        contentContainerStyle={styles.slides}
      >
        {items.map((item) => (
          <View key={item.key} style={[styles.banner, { width: slide, backgroundColor: colors.night }]}>
            <Image source={item.image} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="right" accessible={false} />
            <Shade id={item.key} />
            {item.tag ? (
              <View style={styles.tag}>
                {item.tag.icon}
                <Text style={[typography.caption, styles.white]}>{item.tag.label}</Text>
              </View>
            ) : null}
            <View style={styles.copy}>
              <Text style={[typography.h2, styles.white]}>{item.title}</Text>
              {item.body ? <Text style={[typography.small, styles.soft]}>{item.body}</Text> : null}
            </View>
            <Button label={item.action} variant="white" size="sm" iconAfter icon={<ArrowRight size={17} />} onPress={item.onPress} style={styles.button} />
          </View>
        ))}
      </ScrollView>
      {items.length > 1 ? (
        <View style={styles.dots} importantForAccessibility="no-hide-descendants">
          {items.map((item, index) => (
            <View key={item.key} style={[styles.dot, { backgroundColor: index === page ? colors.night : colors.borderStrong }, index === page && styles.current]} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** Darkens the left of a picture, so white words can be read on it. */
function Shade({ id }: { id: string }) {
  return (
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none">
      <Defs>
        <LinearGradient id={`shade-${id}`} x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor="#120C08" stopOpacity="0.74" />
          <Stop offset="0.5" stopColor="#120C08" stopOpacity="0.5" />
          <Stop offset="0.82" stopColor="#120C08" stopOpacity="0" />
        </LinearGradient>
      </Defs>
      <Rect width="100%" height="100%" fill={`url(#shade-${id})`} />
    </Svg>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.md },
  slides: { paddingHorizontal: spacing.lg, gap: spacing.md },
  banner: { minHeight: 226, borderRadius: radius.xl, overflow: 'hidden', padding: spacing.lg, gap: spacing.md, alignItems: 'flex-start' },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
    backgroundColor: 'rgba(20,14,10,0.5)',
  },
  copy: { maxWidth: '66%', gap: spacing.xs },
  white: { color: '#FFFFFF' },
  soft: { color: 'rgba(255,255,255,0.92)' },
  button: { marginTop: 'auto' },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  current: { width: 20 },
});
