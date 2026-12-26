import { useEffect, useRef, useState, type ComponentProps } from 'react';
import { Animated, Keyboard, Pressable, StyleSheet, View } from 'react-native';
import type { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '@/src/components/ui/Typography';
import { useReducedMotion } from '@/src/hooks/useReducedMotion';
import { useTheme } from '@/src/theme/ThemeProvider';
import { elevation } from '@/src/theme/elevation';
import { layout, radius, spacing, typography } from '@/src/theme/metrics';

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

const PILL = 54;

/** How much room screens leave for the dock. */
export function useDockSpace(): number {
  const { bottom } = useSafeAreaInsets();
  return layout.dockHeight + layout.dockGap * 2 + bottom;
}

/** The floating tab bar. A sun-coloured pill slides to the open tab. */
export function TabDock({ state, descriptors, emitter, navigateToTab }: TabBarProps) {
  const { colors } = useTheme();
  const { bottom } = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const [width, setWidth] = useState(0);
  const [typing, setTyping] = useState(false);
  const position = useRef(new Animated.Value(state.index)).current;
  const slot = width / state.routes.length;

  useEffect(() => {
    if (reducedMotion) position.setValue(state.index);
    else Animated.spring(position, { toValue: state.index, speed: 16, bounciness: 7, useNativeDriver: true }).start();
  }, [position, reducedMotion, state.index]);

  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setTyping(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setTyping(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  if (typing) return null;

  return (
    <View style={[styles.dock, elevation.overlay, { bottom: layout.dockGap + bottom, backgroundColor: colors.night }]}>
      <View style={styles.row} accessibilityRole="tablist" onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
        {width > 0 ? (
          <Animated.View
            style={[
              styles.pill,
              {
                backgroundColor: colors.gold,
                left: (slot - PILL) / 2,
                transform: [{ translateX: Animated.multiply(position, slot) }],
              },
            ]}
          />
        ) : null}
        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          const active = state.index === index;
          const label = options.title ?? route.name;
          const badge = options.tabBarBadge;
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityLabel={badge ? `${label}, ${badge}` : label}
              accessibilityState={{ selected: active }}
              onPress={() => {
                const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                if (!active && !event.defaultPrevented) navigateToTab(route.key);
              }}
              onLongPress={() => emitter.emit({ type: 'tabLongPress', target: route.key })}
              style={styles.tab}
            >
              <View style={styles.icon}>
                {options.tabBarIcon?.({ focused: active, color: active ? colors.onSun : 'rgba(255,255,255,0.82)', size: 22 })}
                {badge ? (
                  <View style={[styles.badge, { backgroundColor: colors.danger, borderColor: colors.night }]}>
                    <Text style={styles.badgeText}>{Number(badge) > 9 ? '9+' : badge}</Text>
                  </View>
                ) : null}
              </View>
              <Text
                numberOfLines={1}
                style={[typography.caption, styles.label, { color: active ? colors.gold : 'rgba(255,255,255,0.82)' }]}
                adjustsFontSizeToFit
                minimumFontScale={0.8}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  dock: {
    position: 'absolute',
    alignSelf: 'center',
    left: spacing.md,
    right: spacing.md,
    height: layout.dockHeight,
    borderRadius: radius.xl,
    paddingHorizontal: spacing.xs,
  },
  row: { flex: 1, flexDirection: 'row' },
  pill: { position: 'absolute', top: 7, width: PILL, height: 32, borderRadius: radius.pill },
  tab: { flex: 1, alignItems: 'center', paddingTop: 7, gap: 3 },
  icon: { width: PILL, height: 32, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 11.5, lineHeight: 15, paddingHorizontal: 2 },
  badge: {
    position: 'absolute',
    top: -2,
    right: 6,
    minWidth: 19,
    height: 19,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  badgeText: { color: '#FFFFFF', fontSize: 10, lineHeight: 13, fontWeight: '700' },
});
