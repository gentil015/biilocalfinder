import { StyleSheet, View } from 'react-native';
import { tradeFor } from '@/src/theme/trades';

/** The colour and picture of a trade. Pass the surest words first: category, then service, then title. */
export function TradeTile({ of, size = 56 }: { of: (string | null | undefined)[]; size?: number }) {
  const { icon: Icon, color, ink } = tradeFor(...of);
  return (
    <View style={[styles.tile, { width: size, height: size, borderRadius: size * 0.32, backgroundColor: color }]}>
      <Icon size={size * 0.46} color={ink} strokeWidth={2.2} />
    </View>
  );
}

const styles = StyleSheet.create({ tile: { alignItems: 'center', justifyContent: 'center' } });
