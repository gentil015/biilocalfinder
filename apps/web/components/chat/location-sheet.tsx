'use client';

import { useState } from 'react';
import { LocateFixed, MapPin } from 'lucide-react';
import { useI18n } from '@/components/locale-provider';
import { LocationPickerMap } from '@/components/location-picker-map';
import { ChatSheet, SheetRow } from '@/components/chat/chat-sheet';
import type { ChatLocation } from '@/lib/chat';

const KIGALI = { lat: -1.9441, lng: 30.0619 };
const ROUGH_METRES = 150;

/** Nothing is sent until the person has seen the pin and pressed the button. */
export function LocationSheet({ onClose, onSend }: { onClose: () => void; onSend: (location: ChatLocation) => void }) {
  const { translateMessage: tr } = useI18n();
  const [point, setPoint] = useState<{ lat: number; lng: number } | null>(null);
  const [rough, setRough] = useState(false);
  const [moved, setMoved] = useState(false);
  const [finding, setFinding] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [label, setLabel] = useState('');

  function findMe() {
    if (!navigator.geolocation) {
      setError('Your browser cannot find your location. Choose it on the map.');
      return;
    }
    setFinding(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setFinding(false);
        setPoint({ lat: coords.latitude, lng: coords.longitude });
        setRough(coords.accuracy > ROUGH_METRES);
        setMoved(true);
      },
      (reason) => {
        setFinding(false);
        setError(
          reason.code === reason.PERMISSION_DENIED
            ? 'Location is turned off for this site. Allow it in your browser, or choose the place on the map.'
            : 'We could not find your location. Try again, or choose it on the map.',
        );
      },
      { enableHighAccuracy: true, timeout: 15_000, maximumAge: 30_000 },
    );
  }

  return (
    <ChatSheet title={tr('Share a location')} onClose={onClose}>
      {!point ? (
        <>
          <SheetRow
            icon={<LocateFixed className="h-5 w-5" />}
            label={tr(finding ? 'Finding you…' : 'Where I am now')}
            hint={tr('You will see it on a map before it is sent.')}
            onClick={() => !finding && findMe()}
          />
          <SheetRow
            icon={<MapPin className="h-5 w-5" />}
            label={tr('Choose on the map')}
            hint={tr('For another place, like your home or shop.')}
            onClick={() => {
              setPoint(KIGALI);
              setRough(false);
              setMoved(false);
            }}
          />
          {error && (
            <p className="error-text mt-2" role="alert">
              {tr(error)}
            </p>
          )}
        </>
      ) : (
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (!moved) return;
            onSend({
              latitude: Number(point.lat.toFixed(6)),
              longitude: Number(point.lng.toFixed(6)),
              ...(label.trim() ? { label: label.trim() } : {}),
            });
          }}
        >
          <p className="mb-2 text-sm text-ink-600">
            {tr(
              rough
                ? 'This may not be exact. Move the pin to the right place.'
                : moved
                  ? 'Is the pin in the right place? You can move it.'
                  : 'Tap the map to put the pin in the right place.',
            )}
          </p>
          <div className="overflow-hidden rounded-lg">
            <LocationPickerMap
              center={point}
              height={260}
              onCenterChange={(next) => {
                setPoint(next);
                setMoved(true);
                setRough(false);
              }}
            />
          </div>
          <label htmlFor="location-label" className="mt-3 block text-sm font-semibold text-ink-800">
            {tr('How to find it (optional)')}
          </label>
          <input
            id="location-label"
            value={label}
            maxLength={200}
            onChange={(event) => setLabel(event.target.value)}
            placeholder={tr('Example: blue gate next to the school')}
            className="mt-1"
          />
          <button type="submit" disabled={!moved} className="btn-primary mt-4 w-full">
            {tr('Send this location')}
          </button>
          <p className="mt-2 text-center text-sm text-ink-600">{tr('Only the people in this chat can see it.')}</p>
        </form>
      )}
    </ChatSheet>
  );
}
