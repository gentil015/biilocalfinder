import { useRef } from 'react';
import { Animated, Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native';
import { useReducedMotion } from '@/src/hooks/useReducedMotion';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

/** Anything you can tap: it sinks a little under the finger and springs back. */
export function Press({
  style,
  onPressIn,
  onPressOut,
  ...props
}: Omit<PressableProps, 'style'> & { style?: StyleProp<ViewStyle> }) {
  const scale = useRef(new Animated.Value(1)).current;
  const reducedMotion = useReducedMotion();
  const move = (toValue: number) => {
    if (reducedMotion) return;
    Animated.spring(scale, { toValue, speed: 40, bounciness: toValue === 1 ? 8 : 0, useNativeDriver: true }).start();
  };
  return (
    <AnimatedPressable
      {...props}
      onPressIn={(event) => {
        move(0.965);
        onPressIn?.(event);
      }}
      onPressOut={(event) => {
        move(1);
        onPressOut?.(event);
      }}
      style={[style, { transform: [{ scale }] }]}
    />
  );
}
