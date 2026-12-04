const forest = '#087F5B';
const forestDark = '#056B4F';
const forestSoft = '#E6F1EC';
const ivory = '#F7F8F3';
const surface = '#FFFFFF';
const gold = '#D8A64E';
const ink = '#17231F';
const inkSecondary = '#4F5E56';
const inkMuted = '#78847F';
const line = '#E8EDE9';

export const lightColors = {
  primary: forest,
  primaryDark: forestDark,
  primarySoft: forestSoft,
  background: ivory,
  surface,
  surfaceAlt: '#F0F4EF',
  surfaceElevated: '#FFFFFF',
  surfaceMuted: '#E8EDE9',
  text: ink,
  textSecondary: inkSecondary,
  textMuted: inkMuted,
  textOnPrimary: '#FFFFFF',
  border: line,
  borderStrong: '#D3DDD5',
  gold,
  goldSoft: '#F7EDD7',
  success: '#0F7A4F',
  successSoft: '#E6F1EC',
  warning: '#8A5A10',
  warningSoft: '#FBF0DA',
  danger: '#B3352B',
  dangerSoft: '#FBE6E4',
  info: '#2B6D9C',
  infoSoft: '#E7F0F7',
  overlay: 'rgba(16, 58, 43, 0.45)',
  skeleton: '#E8EDE9',
  white: '#FFFFFF',
};

export const darkColors: typeof lightColors = {
  primary: '#86EFAC',
  primaryDark: '#BBF7D0',
  primarySoft: '#173B2B',
  background: '#0B1712',
  surface: '#122019',
  surfaceAlt: '#182A21',
  surfaceElevated: '#1C2E24',
  surfaceMuted: '#223229',
  text: '#F6F1E7',
  textSecondary: '#C9D6CD',
  textMuted: '#AFBFB4',
  textOnPrimary: '#0B1712',
  border: '#2A3D31',
  borderStrong: '#3D5345',
  gold,
  goldSoft: '#3B2F18',
  success: '#7DD3A0',
  successSoft: '#173B2B',
  warning: '#F0B862',
  warningSoft: '#3B2E17',
  danger: '#F08A80',
  dangerSoft: '#3C211E',
  info: '#8CC6EF',
  infoSoft: '#1B3040',
  overlay: 'rgba(0, 0, 0, 0.6)',
  skeleton: '#223229',
  white: '#FFFFFF',
};

export type AppColors = typeof lightColors;
export type ThemeMode = 'light' | 'dark';

export const themes: Record<ThemeMode, AppColors> = {
  light: lightColors,
  dark: darkColors,
};
