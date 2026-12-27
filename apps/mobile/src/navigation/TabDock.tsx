import { useEffect, useRef, useState, type ComponentProps } from 'react';
import { Animated, Keyboard, Pressable, StyleSheet, View } from 'react-native';
import type { Tabs } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Press } from '@/src/components/ui/Press';
import { Text } from '@/src/components/ui/Typography';
import { useReducedMotion } from '@/src/hooks/useReducedMotion';
import { useTheme } from '@/src/theme/ThemeProvider';
import { elevation } from '@/src/theme/elevation';
import { borderWidth, layout, radius, spacing, typography } from '@/src/theme/metrics';

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

const PILL = 50;

/** How much room screens leave for the dock. */
export function useDockSpace(): number {
  const { bottom } = useSafeAreaInsets();
  return layout.dockHeight + layout.dockGap * 2 + bottom;
}

/** The tab that stands beside the bar as its own round button. */
const APART = 'explore';

/** The floating white tab bar. A black pill slides to the open tab. */
export function TabDock({ state, descriptors, emitter, navigateToTab }: TabBarProps) {
  const { colors } = useTheme();
  const { bottom } = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const [width, setWidth] = useState(0);
  const [typing, setTyping] = useState(false);
  const open = state.routes[state.index];
  const inBar = state.routes.filter((route) => route.name !== APART);
  const apart = state.routes.find((route) => route.name === APART);
  const slot = width / inBar.length;
  const place = inBar.findIndex((route) => route.key === open.key);
  const position = useRef(new Animated.Value(Math.max(place, 0))).current;

  useEffect(() => {
    if (place < 0) return;
    if (reducedMotion) position.setValue(place);
    else Animated.spring(position, { toValue: place, speed: 16, bounciness: 6, useNativeDriver: true }).start();
  }, [place, position, reducedMotion]);

  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setTyping(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => setTyping(false));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  if (typing) return null;

  const press = (route: (typeof state.routes)[number]) => ({
    onPress: () => {
      const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
      if (route.key !== open.key && !event.defaultPrevented) navigateToTab(route.key);
    },
    onLongPress: () => void emitter.emit({ type: 'tabLongPress', target: route.key }),
  });
  const surface = [elevation.overlay, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }];

  return (
    <View style={[styles.dock, { bottom: layout.dockGap + bottom }]} accessibilityRole="tablist" pointerEvents="box-none">
      <View style={[styles.bar, surface]}>
        <View style={styles.row} onLayout={(event) => setWidth(event.nativeEvent.layout.width)}>
          {width > 0 && place >= 0 ? (
            <Animated.View
              style={[
                styles.pill,
                {
                  backgroundColor: colors.night,
                  left: (slot - PILL) / 2,
                  transform: [{ translateX: Animated.multiply(position, slot) }],
                },
              ]}
            />
          ) : null}
          {inBar.map((route) => {
            const { options } = descriptors[route.key];
            const active = route.key === open.key;
            const label = options.title ?? route.name;
            const badge = options.tabBarBadge;
            return (
              <Pressable
                key={route.key}
                accessibilityRole="tab"
                accessibilityLabel={badge ? `${label}, ${badge}` : label}
                accessibilityState={{ selected: active }}
                {...press(route)}
                style={styles.tab}
              >
                <View style={styles.icon}>
                  {options.tabBarIcon?.({ focused: active, color: active ? colors.white : colors.textMuted, size: 21 })}
                  {badge ? (
                    <View style={[styles.badge, { backgroundColor: colors.danger, borderColor: colors.surfaceElevated }]}>
                      <Text style={styles.badgeText}>{Number(badge) > 9 ? '9+' : badge}</Text>
                    </View>
                  ) : null}
                </View>
                <Text
                  numberOfLines={1}
                  style={[typography.caption, styles.label, { color: active ? colors.text : colors.textMuted }]}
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
      {apart ? (
        <Press
          accessibilityRole="tab"
          accessibilityLabel={descriptors[apart.key].options.title ?? apart.name}
          accessibilityState={{ selected: apart.key === open.key }}
          {...press(apart)}
          style={[styles.apart, surface, apart.key === open.key && { backgroundColor: colors.night, borderColor: colors.night }]}
        >
          {descriptors[apart.key].options.tabBarIcon?.({
            focused: apart.key === open.key,
            color: apart.key === open.key ? colors.white : colors.text,
            size: 24,
          })}
        </Press>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  dock: { position: 'absolute', left: spacing.md, right: spacing.md, flexDirection: 'row', gap: spacing.sm },
  bar: { flex: 1, height: layout.dockHeight, borderRadius: radius.pill, borderWidth: borderWidth.thin, paddingHorizontal: spacing.sm },
  apart: {
    width: layout.dockHeight,
    height: layout.dockHeight,
    borderRadius: radius.pill,
    borderWidth: borderWidth.thin,
    alignItems: 'center',
    justifyContent: 'center',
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
