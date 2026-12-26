import { useEffect, useId, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import Svg, { Circle, Defs, G, LinearGradient, Mask, Path, Pattern, RadialGradient, Rect, Stop } from 'react-native-svg';
import { useReducedMotion } from '@/src/hooks/useReducedMotion';
import { motion } from '@/src/theme/metrics';
import { skyAt } from '@/src/theme/sky';

const HOMES = [
  [26, 91, 0.62],
  [44, 87, 0.74],
  [334, 95, 0.62],
  [352, 92, 0.7],
];
const STARS = [
  [22, 40, 1.2], [58, 84, 0.9], [96, 22, 1.4], [132, 66, 0.9], [170, 34, 1.1], [204, 92, 0.8], [238, 18, 1.2],
  [276, 58, 1], [312, 28, 1.5], [346, 74, 0.9], [372, 44, 1.1], [150, 118, 0.8], [40, 130, 1], [300, 122, 0.9],
];

/**
 * The hills of Rwanda under the sky as it is right now: dawn, day, sunset or a
 * night with stars. Fills its parent. `hills` is how high the land stands and
 * `height` where the sun is on it: 1 is just above the back hill.
 */
export function SkyScene({
  hills = 104,
  sun = 78,
  height = 0.98,
  homes = true,
}: {
  hills?: number;
  sun?: number;
  height?: number;
  homes?: boolean;
}) {
  const sky = skyAt(new Date());
  const id = useId().replace(/\W/g, '');
  const reducedMotion = useReducedMotion();
  const rise = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reducedMotion) {
      rise.setValue(1);
      return;
    }
    const animation = Animated.timing(rise, { toValue: 1, duration: 1100, easing: motion.easing, useNativeDriver: true });
    animation.start();
    return () => animation.stop();
  }, [reducedMotion, rise]);

  const box = sun * 3;
  return (
    <View style={[StyleSheet.absoluteFill, styles.scene]} accessible={false} importantForAccessibility="no-hide-descendants" pointerEvents="none">
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
        <Defs>
          <LinearGradient id={`sky${id}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={sky.colors[0]} />
            <Stop offset="0.5" stopColor={sky.colors[1]} />
            <Stop offset="0.78" stopColor={sky.colors[2]} />
            <Stop offset="1" stopColor={sky.colors[3]} />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#sky${id})`} />
        {sky.night ? STARS.map(([x, y, r]) => <Circle key={`${x}-${y}`} cx={`${x / 3.9}%`} cy={y} r={r} fill="#FFFFFF" opacity={0.85} />) : null}
      </Svg>

      <Animated.View
        style={[
          styles.sun,
          {
            width: box,
            height: box,
            right: 46 - sun,
            bottom: hills * height - box / 2,
            transform: [{ translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [hills * 0.7, 0] }) }],
          },
        ]}
      >
        <Svg width={box} height={box} viewBox="0 0 120 120">
          <Defs>
            <RadialGradient id={`glow${id}`} cx="60" cy="60" r="60" gradientUnits="userSpaceOnUse">
              <Stop offset="0.3" stopColor={sky.glow} stopOpacity={sky.night ? 0.4 : 0.7} />
              <Stop offset="1" stopColor={sky.glow} stopOpacity="0" />
            </RadialGradient>
          </Defs>
          <Circle cx="60" cy="60" r="60" fill={`url(#glow${id})`} />
          <Circle cx="60" cy="60" r={sky.night ? 14 : 20} fill={sky.light} />
          {sky.night ? (
            <G fill="#D9D4BF">
              <Circle cx="55" cy="56" r="3" />
              <Circle cx="65" cy="64" r="2.2" />
              <Circle cx="63" cy="53" r="1.5" />
            </G>
          ) : null}
        </Svg>
      </Animated.View>

      <Svg style={styles.land} width="100%" height={hills} viewBox="0 0 390 160" preserveAspectRatio="none">
        <Defs>
          <Pattern id={`weave${id}`} width="26" height="26" patternUnits="userSpaceOnUse">
            <Path fillRule="evenodd" d="M13 1 25 13 13 25 1 13zM13 5.5 20.5 13 13 20.5 5.5 13zM13 9l4 4-4 4-4-4z" fill="#FFFFFF" />
          </Pattern>
          <LinearGradient id={`fade${id}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="#FFFFFF" stopOpacity="0" />
            <Stop offset="1" stopColor="#FFFFFF" stopOpacity="1" />
          </LinearGradient>
          <Mask id={`front${id}`}>
            <Rect y="104" width="390" height="56" fill={`url(#fade${id})`} />
          </Mask>
        </Defs>
        <Path d="M0 44C34 16 66 12 104 32s62 22 98-2 74-26 112 0 52 18 76-2v132H0z" fill={sky.hills[0]} />
        <Path d="M0 74C44 40 86 40 130 64s80 18 124-8 92-14 136 14v90H0z" fill={sky.hills[1]} />
        <G fill="none" stroke="#FFFFFF" strokeOpacity={0.13} strokeWidth={1.2}>
          <Path d="M0 84C44 50 86 50 130 74s80 18 124-8 92-14 136 14" />
          <Path d="M0 95C44 62 86 62 130 85s80 17 124-8 92-13 136 14" />
        </G>
        <Path d="M0 108C52 80 110 84 168 106s110 12 158-4 48-2 64 4v54H0z" fill={sky.hills[2]} />
        {(homes ? HOMES : []).map(([x, y, scale]) => (
          <G key={x} transform={`translate(${x} ${y}) scale(${scale})`}>
            <Path d="M2 10h22v14H2z" fill={sky.hills[3]} />
            <Path d="M-1 11 13 0l14 11z" fill="#C8693C" />
            <Path d="M6 14h5v5H6zM15 14h5v5h-5z" fill="#FFD27A" />
          </G>
        ))}
        <Path d="M0 134C70 110 150 112 226 128s120 8 164-6v38H0z" fill={sky.hills[3]} />
        <Path d="M0 134C70 110 150 112 226 128s120 8 164-6v38H0z" fill={`url(#weave${id})`} opacity={0.12} mask={`url(#front${id})`} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  scene: { overflow: 'hidden' },
  sun: { position: 'absolute' },
  land: { position: 'absolute', left: 0, right: 0, bottom: -1 },
});
