'use client';

import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useTheme } from '@/components/theme-provider';

// Our own pin as inline SVG: no extra downloads, and it matches the logo.
const PIN = L.divIcon({
  className: '',
  html: '<svg viewBox="0 0 28 32" width="32" height="37" aria-hidden="true"><path fill="#0F5C4D" stroke="#fff" stroke-width="1.5" d="M14 1c7.200 0 13 5.600 13 12.600C27 22.500 14 31 14 31S1 22.500 1 13.600C1 6.600 6.800 1 14 1Z"/><path fill="#F2A922" d="m14 7.500 6 6-6 6-6-6 6-6Z"/></svg>',
  iconSize: [32, 37],
  iconAnchor: [16, 36],
  tooltipAnchor: [0, -34],
});

export interface MapMarker {
  id: string;
  lat: number;
  lng: number;
  label?: string;
  onClick?: () => void;
}

export interface MapCircle {
  lat: number;
  lng: number;
  radiusKm: number;
  color?: string;
}

export function LeafletMap({
  markers = [],
  circles = [],
  center,
  zoom = 12,
  height = 320,
  draggableCenter = false,
  onCenterChange,
  onMapClick,
  userMarker,
}: {
  markers?: MapMarker[];
  circles?: MapCircle[];
  center?: { lat: number; lng: number };
  zoom?: number;
  height?: number | string;
  // When true, `center` renders as a draggable pin (service-area editor).
  draggableCenter?: boolean;
  onCenterChange?: (pos: { lat: number; lng: number }) => void;
  onMapClick?: (pos: { lat: number; lng: number }) => void;
  userMarker?: { lat: number; lng: number };
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const { resolvedTheme } = useTheme();

  // Map instance: created once, torn down on unmount.
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const fallback = { lat: -1.9441, lng: 30.0619 }; // Kigali — sane default if nothing else is known
    const map = L.map(containerRef.current, { zoomControl: true, scrollWheelZoom: false }).setView(
      [center?.lat ?? fallback.lat, center?.lng ?? fallback.lng],
      zoom,
    );
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);
    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    if (onMapClick) {
      map.on('click', (e) => onMapClick({ lat: e.latlng.lat, lng: e.latlng.lng }));
    }

    return () => {
      // A zoom animation can outlive this component. Leaflet finishes it from
      // a 250ms fallback timer plus a `transitionend` listener, and both run
      // `_onZoomTransitionEnd` → `_move` → `_getMapPanePos`, which reads
      // `_mapPane` — and `map.remove()` deletes it. That is the
      // "Cannot read properties of undefined (reading '_leaflet_pos')" crash.
      // Every one of those paths bails out when `_animatingZoom` is false, so
      // clear the flag before tearing the map down.
      (map as unknown as { _animatingZoom?: boolean })._animatingZoom = false;
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Redraw whenever the data or the theme changes. Strokes are lighter in dark
  // mode, where the tiles are dark.
  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;
    group.clearLayers();

    const stroke = resolvedTheme === 'dark' ? '#80D4C1' : '#0F5C4D';
    const dot = resolvedTheme === 'dark' ? '#A8CDF1' : '#1F5E9B';

    for (const c of circles) {
      L.circle([c.lat, c.lng], { radius: c.radiusKm * 1000, color: c.color ?? stroke, fillOpacity: 0.08 }).addTo(group);
    }

    for (const m of markers) {
      const marker = L.marker([m.lat, m.lng], { icon: PIN, title: m.label, alt: m.label }).addTo(group);
      if (m.label) marker.bindTooltip(m.label);
      if (m.onClick) marker.on('click', m.onClick);
    }

    if (userMarker) {
      L.circleMarker([userMarker.lat, userMarker.lng], {
        radius: 8,
        color: dot,
        fillColor: dot,
        fillOpacity: 0.9,
      })
        .bindTooltip('Your location')
        .addTo(group);
    }

    if (center) {
      const centerMarker = L.marker([center.lat, center.lng], { icon: PIN, draggable: draggableCenter }).addTo(group);
      if (draggableCenter && onCenterChange) {
        centerMarker.on('dragend', () => {
          const pos = centerMarker.getLatLng();
          onCenterChange({ lat: pos.lat, lng: pos.lng });
        });
      }
    }

    // Fit bounds when there's more than one point to show, otherwise just
    // recenter on whatever the single point of interest is.
    const points: [number, number][] = [
      ...markers.map((m): [number, number] => [m.lat, m.lng]),
      ...(center ? [[center.lat, center.lng] as [number, number]] : []),
      ...(userMarker ? [[userMarker.lat, userMarker.lng] as [number, number]] : []),
    ];
    if (points.length > 1) {
      map.fitBounds(points, { padding: [32, 32], maxZoom: 14 });
    } else if (points.length === 1) {
      map.setView(points[0], zoom);
    }
  }, [markers, circles, center, userMarker, draggableCenter, onCenterChange, zoom, resolvedTheme]);

  return <div ref={containerRef} style={{ height, width: '100%' }} className="overflow-hidden" />;
}
