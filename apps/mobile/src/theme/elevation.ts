import type { ViewStyle } from 'react-native';

export const elevation = {
  none: {} as ViewStyle,
  subtle: {
    shadowColor: '#0B1B30',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 14,
    elevation: 2,
  } satisfies ViewStyle,
  raised: {
    shadowColor: '#0B1B30',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.12,
    shadowRadius: 24,
    elevation: 6,
  } satisfies ViewStyle,
  overlay: {
    shadowColor: '#0B1B30',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.28,
    shadowRadius: 24,
    elevation: 8,
  } satisfies ViewStyle,
};
