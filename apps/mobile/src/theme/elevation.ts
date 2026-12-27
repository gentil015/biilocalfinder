import type { ViewStyle } from 'react-native';

export const elevation = {
  none: {} as ViewStyle,
  subtle: {
    shadowColor: '#17181A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 14,
    elevation: 2,
  } satisfies ViewStyle,
  raised: {
    shadowColor: '#17181A',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.1,
    shadowRadius: 24,
    elevation: 6,
  } satisfies ViewStyle,
  overlay: {
    shadowColor: '#17181A',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.16,
    shadowRadius: 24,
    elevation: 8,
  } satisfies ViewStyle,
};
