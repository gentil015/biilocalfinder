import { StyleSheet, View } from 'react-native';
import { CalendarHeart, ClipboardList, Mail, MapPin, Mic, Shirt } from '@/src/components/icons';
import { TradeTile } from '@/src/components/domain/TradeTile';
import type { Thing } from '@/src/services/api/endpoints/plans';
import { useTheme } from '@/src/theme/ThemeProvider';

/** The trade whose picture fits; the rest have no picture and show an icon. */
const PICTURES: Partial<Record<Thing, string>> = {
  photography: 'photo', catering: 'food', decoration: 'decor', dj: 'dj', car: 'car', cleaning: 'clean',
  // The picture for events is a cake.
  cake: 'event',
};
const ICONS: Partial<Record<Thing, typeof Mic>> = { venue: MapPin, mc: Mic, clothes: Shirt, invitations: Mail };

/** The picture of one thing to arrange for an event. */
export function ThingTile({ thing, size = 56 }: { thing: Thing | null; size?: number }) {
  const { colors } = useTheme();
  const picture = thing ? PICTURES[thing] : undefined;
  if (picture) return <TradeTile of={[picture]} size={size} />;
  const Icon = (thing && ICONS[thing]) || (thing ? CalendarHeart : ClipboardList);
  return (
    <View style={[styles.tile, { width: size, height: size, borderRadius: size * 0.3, backgroundColor: colors.background }]}>
      <Icon size={size * 0.44} color={colors.text} strokeWidth={1.8} />
    </View>
  );
}

const styles = StyleSheet.create({ tile: { alignItems: 'center', justifyContent: 'center' } });
