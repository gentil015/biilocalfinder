import { Easing, Platform, StyleSheet, type StyleProp, type TextStyle } from 'react-native';

export const spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

export const radius = {
  sm: 10,
  md: 16,
  lg: 22,
  xl: 28,
  pill: 999,
} as const;

/** Bricolage Grotesque for headings, Instrument Sans for the rest: the same pair as the website. */
const FACES = {
  display: { web: 'Bricolage Grotesque', ios: 'BricolageGrotesque', android: 'BricolageGrotesque', weights: [600, 700, 800] },
  body: { web: 'Instrument Sans', ios: 'InstrumentSans', android: 'InstrumentSans', weights: [400, 500, 600, 700] },
} as const;
const WEIGHT_NAMES: Record<number, string> = {
  400: 'Regular',
  500: 'Medium',
  600: 'SemiBold',
  700: 'Bold',
  800: 'ExtraBold',
};

/**
 * One font file for each weight. On a phone the file alone carries the weight:
 * Android looks for another file when `fontWeight` is also bold, finds none, and
 * silently shows its own system font instead.
 */
export function face(family: keyof typeof FACES, weight: number): TextStyle {
  const { web, ios, android, weights } = FACES[family];
  const nearest = [...weights].reverse().find((option) => option <= weight) ?? weights[0];
  if (Platform.OS === 'web') return { fontFamily: web, fontWeight: String(nearest) as TextStyle['fontWeight'] };
  const name = WEIGHT_NAMES[nearest];
  return { fontFamily: Platform.OS === 'ios' ? `${ios}-${name}` : `${android}_${nearest}${name}` };
}

/** Turns a `fontWeight` written on top of a text style into the right font file. */
export function withFace(style: StyleProp<TextStyle>): TextStyle {
  const { fontWeight, ...flat } = StyleSheet.flatten(style) ?? {};
  if (fontWeight === undefined) return flat;
  const weight = fontWeight === 'bold' ? 700 : fontWeight === 'normal' ? 400 : Number(fontWeight);
  return { ...flat, ...face(flat.fontFamily?.startsWith('Bricolage') ? 'display' : 'body', weight || 400) };
}

export const typography = {
  hero: { ...face('display', 700), fontSize: 38, lineHeight: 41, letterSpacing: -1.2 },
  display: { ...face('display', 700), fontSize: 32, lineHeight: 36, letterSpacing: -0.9 },
  h1: { ...face('display', 700), fontSize: 28, lineHeight: 33, letterSpacing: -0.7 },
  h2: { ...face('display', 700), fontSize: 22, lineHeight: 27, letterSpacing: -0.5 },
  h3: { ...face('display', 700), fontSize: 18, lineHeight: 23, letterSpacing: -0.3 },
  body: { ...face('body', 400), fontSize: 16, lineHeight: 23 },
  bodyStrong: { ...face('body', 600), fontSize: 16, lineHeight: 22 },
  small: { ...face('body', 400), fontSize: 14, lineHeight: 19 },
  caption: { ...face('body', 500), fontSize: 12.5, lineHeight: 17 },
  eyebrow: { ...face('body', 700), fontSize: 12, lineHeight: 16, letterSpacing: 0.2 },
  button: { ...face('body', 700), fontSize: 16, lineHeight: 20 },
  metric: { ...face('display', 700), fontSize: 30, lineHeight: 34, letterSpacing: -0.8 },
} satisfies Record<string, TextStyle>;

export const borderWidth = {
  hairline: 1,
  thin: 1,
  thick: 2,
} as const;

export const hit = {
  min: 44,
  compact: 36,
} as const;

export const motion = {
  fast: 140,
  normal: 220,
  slow: 320,
  easing: Easing.out(Easing.cubic),
} as const;

export const layout = {
  maxContentWidth: 720,
  /** The floating tab bar, and the space around it. */
  dockHeight: 66,
  dockGap: 12,
} as const;
