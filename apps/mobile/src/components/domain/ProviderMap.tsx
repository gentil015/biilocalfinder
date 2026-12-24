import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { TileMap } from '@/src/components/chat/TileMap';
import { ProviderCard } from '@/src/components/domain/ProviderCard';
import type { ChatLocation } from '@/src/features/messaging/chat';
import { useI18n } from '@/src/i18n';
import type { ProviderDetail } from '@/src/types/api';

/** Professionals on a map. Tapping a pin shows who it is before opening them. */
export function ProviderMap({
  providers,
  start,
  onOpen,
}: {
  providers: ProviderDetail[];
  start: ChatLocation;
  onOpen: (id: string) => void;
}) {
  const { t } = useI18n();
  const [centre, setCentre] = useState(start);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const placed = providers.filter((provider) => provider.latitude != null && provider.longitude != null);
  const selected = placed.find((provider) => provider.id === selectedId);

  return (
    <View style={styles.root}>
      <TileMap
        point={centre}
        height={420}
        zoom={12}
        onChange={setCentre}
        labels={{ zoomIn: t('core.chatZoomIn'), zoomOut: t('core.chatZoomOut') }}
        markers={placed.map((provider) => ({
          id: provider.id,
          name: provider.businessName,
          latitude: provider.latitude!,
          longitude: provider.longitude!,
          selected: provider.id === selectedId,
        }))}
        onMarker={setSelectedId}
      />
      {selected ? <ProviderCard provider={selected} onPress={() => onOpen(selected.id)} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({ root: { gap: 12 } });
