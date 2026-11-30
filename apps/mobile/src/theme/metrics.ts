import { Easing, Platform, type TextStyle } from 'react-native';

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
  sm: 8,
  md: 12,
  lg: 16,
  xl: 22,
  pill: 999,
} as const;

export const fontFamilies = {
  interRegular: Platform.select({ ios: 'Inter-Regular', android: 'Inter_400Regular', default: 'Inter' }) ?? 'Inter',
  interMedium: Platform.select({ ios: 'Inter-Medium', android: 'Inter_500Medium', default: 'Inter' }) ?? 'Inter',
  interSemiBold: Platform.select({ ios: 'Inter-SemiBold', android: 'Inter_600SemiBold', default: 'Inter' }) ?? 'Inter',
  interBold: Platform.select({ ios: 'Inter-Bold', android: 'Inter_700Bold', default: 'Inter' }) ?? 'Inter',
  manropeSemiBold: Platform.select({ ios: 'Manrope-SemiBold', android: 'Manrope_600SemiBold', default: 'Manrope' }) ?? 'Manrope',
  manropeBold: Platform.select({ ios: 'Manrope-Bold', android: 'Manrope_700Bold', default: 'Manrope' }) ?? 'Manrope',
} as const;

export const typography = {
  display: { fontFamily: fontFamilies.manropeBold, fontSize: 32, lineHeight: 38, fontWeight: '700', letterSpacing: -0.6 },
  h1: { fontFamily: fontFamilies.manropeBold, fontSize: 28, lineHeight: 34, fontWeight: '700', letterSpacing: -0.4 },
  h2: { fontFamily: fontFamilies.manropeBold, fontSize: 22, lineHeight: 28, fontWeight: '700', letterSpacing: -0.3 },
  h3: { fontFamily: fontFamilies.manropeSemiBold, fontSize: 18, lineHeight: 24, fontWeight: '600' },
  body: { fontFamily: fontFamilies.interRegular, fontSize: 15, lineHeight: 22, fontWeight: '400' },
  bodyStrong: { fontFamily: fontFamilies.interSemiBold, fontSize: 15, lineHeight: 22, fontWeight: '600' },
  small: { fontFamily: fontFamilies.interRegular, fontSize: 13, lineHeight: 18, fontWeight: '400' },
  caption: { fontFamily: fontFamilies.interMedium, fontSize: 12, lineHeight: 16, fontWeight: '500' },
  eyebrow: { fontFamily: fontFamilies.interBold, fontSize: 11, lineHeight: 14, fontWeight: '700', letterSpacing: 1.1 },
  button: { fontFamily: fontFamilies.interSemiBold, fontSize: 15, lineHeight: 20, fontWeight: '600' },
  metric: { fontFamily: fontFamilies.interBold, fontSize: 26, lineHeight: 30, fontWeight: '700', letterSpacing: -0.5 },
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
  tabBarHeight: 68,
} as const;
