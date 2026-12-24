import { useMemo, useRef, useState } from 'react';
import { PanResponder, Pressable, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { MapPin, Minus, Plus } from '@/src/components/icons';
import { IconButton } from '@/src/components/ui/IconButton';
import { Text } from '@/src/components/ui/Typography';
import { TILE, fromPixels, toPixels, type ChatLocation } from '@/src/features/messaging/chat';
import { useTheme } from '@/src/theme/ThemeProvider';
import { radius } from '@/src/theme/metrics';

const HEADERS = { 'User-Agent': 'BIILocalFinder/1.0 (mobile app)' };

export type MapMarker = ChatLocation & { id: string; name: string; selected?: boolean };

/**
 * A light map that needs no Google key: the same OpenStreetMap pictures as the
 * website, with the pin fixed in the middle. With `onChange`, dragging moves
 * the map under the pin.
 */
export function TileMap({
  point,
  height,
  zoom: startZoom = 16,
  onChange,
  labels,
  markers,
  onMarker,
}: {
  point: ChatLocation;
  height: number;
  zoom?: number;
  onChange?: (point: ChatLocation) => void;
  labels?: { zoomIn: string; zoomOut: string };
  /** Pins for several places. They replace the single pin in the middle. */
  markers?: MapMarker[];
  onMarker?: (id: string) => void;
}) {
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const [zoom, setZoom] = useState(startZoom);
  const [drag, setDrag] = useState({ x: 0, y: 0 });
  const latest = useRef({ point, zoom, onChange });
  latest.current = { point, zoom, onChange };

  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        // The sheet around the map scrolls; keep the finger on the map.
        onPanResponderTerminationRequest: () => false,
        onPanResponderMove: (_event, { dx, dy }) => setDrag({ x: dx, y: dy }),
        onPanResponderRelease: (_event, { dx, dy }) => {
          const { point: from, zoom: level, onChange: change } = latest.current;
          const centre = toPixels(from, level);
          setDrag({ x: 0, y: 0 });
          if (Math.abs(dx) + Math.abs(dy) > 3) change?.(fromPixels({ x: centre.x - dx, y: centre.y - dy }, level));
        },
        onPanResponderTerminate: () => setDrag({ x: 0, y: 0 }),
      }),
    [],
  );

  const centre = toPixels(point, zoom);
  const left = centre.x - drag.x - width / 2;
  const top = centre.y - drag.y - height / 2;
  const tiles: Array<{ x: number; y: number }> = [];
  if (width) {
    for (let x = Math.floor(left / TILE); x * TILE < left + width; x += 1) {
      for (let y = Math.floor(top / TILE); y * TILE < top + height; y += 1) tiles.push({ x, y });
    }
  }

  return (
    <View
      style={[styles.map, { height, backgroundColor: colors.surfaceAlt }]}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
    >
      <View style={StyleSheet.absoluteFill} {...(onChange ? pan.panHandlers : {})}>
        {tiles.map(({ x, y }) => (
          <Image
            key={`${zoom}/${x}/${y}`}
            source={{ uri: `https://tile.openstreetmap.org/${zoom}/${x}/${y}.png`, headers: HEADERS }}
            cachePolicy="disk"
            style={[styles.tile, { left: x * TILE - left, top: y * TILE - top }]}
          />
        ))}
      </View>
      {markers ? (
        markers.map((marker) => {
          const at = toPixels(marker, zoom);
          return (
            <Pressable
              key={marker.id}
              accessibilityRole="button"
              accessibilityLabel={marker.name}
              accessibilityState={{ selected: marker.selected }}
              onPress={() => onMarker?.(marker.id)}
              style={[styles.marker, { left: at.x - left - 22, top: at.y - top - 41, zIndex: marker.selected ? 1 : 0 }]}
            >
              <MapPin
                size={marker.selected ? 44 : 36}
                color={colors.white}
                fill={marker.selected ? colors.danger : colors.primary}
              />
            </Pressable>
          );
        })
      ) : (
        <View pointerEvents="none" style={[styles.pin, { top: height / 2 - 36 }]}>
          <MapPin size={38} color={colors.white} fill={colors.danger} />
        </View>
      )}
      <Text style={styles.credit}>© OpenStreetMap</Text>
      {onChange && labels ? (
        <View style={styles.zoom}>
          <IconButton icon={<Plus size={20} />} label={labels.zoomIn} onPress={() => setZoom((z) => Math.min(18, z + 1))} />
          <IconButton icon={<Minus size={20} />} label={labels.zoomOut} onPress={() => setZoom((z) => Math.max(9, z - 1))} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  map: { overflow: 'hidden', borderRadius: radius.md, alignSelf: 'stretch' },
  tile: { position: 'absolute', width: TILE, height: TILE },
  pin: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  marker: { position: 'absolute', width: 44, height: 44, alignItems: 'center', justifyContent: 'flex-end' },
  credit: { position: 'absolute', right: 0, bottom: 0, fontSize: 9, color: '#000', backgroundColor: 'rgba(255,255,255,0.8)', paddingHorizontal: 4 },
  zoom: { position: 'absolute', right: 8, top: 8, gap: 8, zIndex: 2 },
});
