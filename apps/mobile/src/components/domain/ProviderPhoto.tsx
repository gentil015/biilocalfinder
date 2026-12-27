import { useState } from 'react';
import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import { TradePicture } from '@/src/components/domain/TradeTile';
import { Avatar } from '@/src/components/ui/Badges';
import { useTheme } from '@/src/theme/ThemeProvider';
import { radius } from '@/src/theme/metrics';

/** Wider than this, times its height, is a logo with a name beside it. */
const WIDE = 2;

/**
 * The provider's own photo or logo, filling its box, kept near the top so a
 * face stays in view. Only a very wide logo shows whole, on a soft copy of
 * itself, as filling would cut its name. Without a photo, or when it
 * fails to load, the 3D picture of their trade stands in with their initials.
 */
export function ProviderPhoto({
  uri,
  name,
  of,
  size,
}: {
  uri?: string | null;
  name: string;
  /** What they do, for the 3D picture; the surest words first. */
  of: (string | null | undefined)[];
  /** How big the 3D picture is. */
  size: number;
}) {
  const { colors } = useTheme();
  const [failed, setFailed] = useState<string | null>(null);
  const [wide, setWide] = useState<string | null>(null);
  if (!uri || failed === uri) {
    return (
      <View style={[StyleSheet.absoluteFill, styles.middle]}>
        <TradePicture of={of} size={size} />
        <View style={[styles.face, { backgroundColor: colors.surfaceElevated }]}>
          <Avatar name={name} size={38} />
        </View>
      </View>
    );
  }
  return (
    <View style={[StyleSheet.absoluteFill, styles.clip]}>
      {wide === uri ? (
        <Image source={{ uri }} style={[StyleSheet.absoluteFill, styles.soft]} contentFit="cover" blurRadius={24} cachePolicy="memory-disk" accessible={false} />
      ) : null}
      <Image
        source={{ uri }}
        style={StyleSheet.absoluteFill}
        contentFit={wide === uri ? 'contain' : 'cover'}
        contentPosition={wide === uri ? 'center' : { top: '20%', left: '50%' }}
        cachePolicy="memory-disk"
        transition={150}
        onLoad={({ source }) => {
          if (source.width > source.height * WIDE) setWide(uri);
        }}
        onError={() => setFailed(uri)}
        accessibilityLabel={name}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  middle: { alignItems: 'center', justifyContent: 'center' },
  clip: { overflow: 'hidden' },
  soft: { opacity: 0.6 },
  face: { position: 'absolute', left: 10, bottom: 10, padding: 3, borderRadius: radius.pill },
});
