'use client';

import dynamic from 'next/dynamic';
import { useMemo } from 'react';
import { useI18n } from '@/components/locale-provider';

const LeafletMap = dynamic(() => import('./leaflet-map').then((m) => m.LeafletMap), {
  ssr: false,
  loading: () => <div className="skeleton h-full w-full !rounded-none" />,
});

export interface MapProvider {
  id: string;
  businessName: string;
  latitude: number | null;
  longitude: number | null;
}

export function SearchResultsMap({
  providers,
  userLocation,
  onSelect,
}: {
  providers: MapProvider[];
  userLocation?: { lat: number; lng: number } | null;
  onSelect: (id: string) => void;
}) {
  const { translateMessage: tr } = useI18n();
  // Stable while the results are the same, so choosing a pin does not redraw
  // the map and throw away the zoom.
  const markers = useMemo(
    () =>
      providers
        .filter((p) => p.latitude != null && p.longitude != null)
        .map((p) => ({ id: p.id, lat: p.latitude!, lng: p.longitude!, label: p.businessName, onClick: () => onSelect(p.id) })),
    [providers, onSelect],
  );

  if (markers.length === 0) {
    return (
      <p className="body-text flex h-full items-center justify-center bg-ink-50 p-6 text-center">
        {tr('None of these providers has put a place on the map yet.')}
      </p>
    );
  }
  return <LeafletMap markers={markers} userMarker={userLocation ?? undefined} height="100%" />;
}
