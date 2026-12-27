import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import { useTheme } from '@/src/theme/ThemeProvider';
import { tradeFor } from '@/src/theme/trades';

type Words = (string | null | undefined)[];

/** The picture of a trade, filling its box. Pass the surest words first: category, then service, then title. */
export function TradePicture({ of, size }: { of: Words; size: number }) {
  const { colors } = useTheme();
  const { icon: Icon, image } = tradeFor(...of);
  return image ? (
    <Image source={image} style={{ width: size, height: size }} contentFit="contain" accessible={false} />
  ) : (
    <Icon size={size * 0.42} color={colors.text} strokeWidth={1.8} />
  );
}

/** The same picture on a small tile, for lists. */
export function TradeTile({ of, size = 56 }: { of: Words; size?: number }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.tile, { width: size, height: size, borderRadius: size * 0.3, backgroundColor: colors.background }]}>
      <TradePicture of={of} size={size} />
    </View>
  );
}

const styles = StyleSheet.create({ tile: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' } });
