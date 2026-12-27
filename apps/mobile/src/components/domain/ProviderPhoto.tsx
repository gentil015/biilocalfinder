import { useState } from 'react';
import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import { TradePicture } from '@/src/components/domain/TradeTile';
import { Avatar } from '@/src/components/ui/Badges';
import { useTheme } from '@/src/theme/ThemeProvider';
import { radius } from '@/src/theme/metrics';

/**
 * The provider's own photo or logo, filling its box. The whole photo shows, on
 * a soft copy of itself, so no face or logo is cut. Without a photo, or when it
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
      <Image source={{ uri }} style={[StyleSheet.absoluteFill, styles.soft]} contentFit="cover" blurRadius={24} cachePolicy="memory-disk" accessible={false} />
      <Image
        source={{ uri }}
        style={StyleSheet.absoluteFill}
        contentFit="contain"
        cachePolicy="memory-disk"
        transition={150}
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
