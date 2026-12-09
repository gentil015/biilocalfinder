const forest = '#0F3D2E';
const forestRich = '#14513C';
const forestSoft = '#E3EDE6';
const ivory = '#FAF6EC';
const surface = '#FFFFFF';
const gold = '#B8893B';
const ink = '#12231B';
const inkSecondary = '#3C4A42';
const inkMuted = '#6F7B74';
const line = '#E6DFCC';

export const lightColors = {
  primary: forest,
  primaryDark: forestRich,
  primarySoft: forestSoft,
  background: ivory,
  surface,
  surfaceAlt: '#F2EBDA',
  surfaceElevated: '#FFFFFF',
  surfaceMuted: '#EFE8D8',
  text: ink,
  textSecondary: inkSecondary,
  textMuted: inkMuted,
  textOnPrimary: '#FFFFFF',
  border: line,
  borderStrong: '#D5CCB6',
  gold,
  goldSoft: '#F5ECD8',
  success: '#1F8A5B',
  successSoft: '#EAF4EF',
  warning: '#C77D0A',
  warningSoft: '#FBF3DD',
  danger: '#B3261E',
  dangerSoft: '#FBEAE8',
  info: '#2563A8',
  infoSoft: '#EAF2FA',
  overlay: 'rgba(15, 61, 46, 0.42)',
  skeleton: '#EBE4D2',
  white: '#FFFFFF',
};

export const darkColors: typeof lightColors = {
  primary: '#86DCAC',
  primaryDark: '#B4ECCF',
  primarySoft: '#183027',
  background: '#0B1612',
  surface: '#12231B',
  surfaceAlt: '#162C23',
  surfaceElevated: '#183027',
  surfaceMuted: '#1D352C',
  text: '#F4EFE2',
  textSecondary: '#D2DDD4',
  textMuted: '#AABAB0',
  textOnPrimary: '#0B1612',
  border: '#2E483C',
  borderStrong: '#446052',
  gold: '#D2A85A',
  goldSoft: '#3A2F18',
  success: '#7DD3A0',
  successSoft: '#163A2A',
  warning: '#F0C06A',
  warningSoft: '#3B2F14',
  danger: '#F08A80',
  dangerSoft: '#3C211E',
  info: '#8CC6EF',
  infoSoft: '#1B3040',
  overlay: 'rgba(0, 0, 0, 0.6)',
  skeleton: '#1D352C',
  white: '#FFFFFF',
};

export type AppColors = typeof lightColors;
export type ThemeMode = 'light' | 'dark';

export const themes: Record<ThemeMode, AppColors> = {
  light: lightColors,
  dark: darkColors,
};
