'use client';

import { useState } from 'react';
import { AlertCircle, MapPinCheck, MapPinX } from 'lucide-react';
import { useI18n } from '@/components/locale-provider';
import { providersApi } from '@/lib/api';

export function ServesYourAreaCheck({ providerId }: { providerId: string }) {
  const { translateMessage: tr } = useI18n();
  const [state, setState] = useState<'idle' | 'checking' | { distanceKm: number | null; serves: boolean } | 'error'>('idle');

  function check() {
    if (!navigator.geolocation) {
      setState('error');
      return;
    }
    setState('checking');
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const result = await providersApi.getPublic(providerId, { lat: pos.coords.latitude, lng: pos.coords.longitude });
          setState({ distanceKm: result.distanceKm, serves: !!result.servesQueriedLocation });
        } catch {
          setState('error');
        }
      },
      () => setState('error'),
      { timeout: 8000 },
    );
  }

  if (state === 'idle') {
    return (
      <button onClick={check} className="btn-secondary btn-sm w-full">
        <MapPinCheck className="h-4 w-4" aria-hidden="true" /> {tr('Check if they work in your area')}
      </button>
    );
  }

  if (state === 'checking') {
    return (
      <p className="flex items-center gap-2 text-sm font-medium text-ink-600" role="status">
        <span
          aria-hidden="true"
          className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-ink-300 border-t-brand-600"
        />
        {tr('Checking your location…')}
      </p>
    );
  }

  if (state === 'error') {
    return (
      <p className="flex items-start gap-2 text-sm font-medium text-ink-600" role="status">
        <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-400" aria-hidden="true" />
        {tr('We could not check your location.')}
      </p>
    );
  }

  const distance = state.distanceKm != null ? ` (${state.distanceKm.toFixed(1)} km)` : '';

  return (
    <p
      className={`flex items-start gap-2 px-3 py-2.5 text-sm font-medium ${
        state.serves ? 'border-success-100 bg-success-50 text-success-700' : 'surface-panel text-ink-600'
      }`}
      role="status"
    >
      {state.serves ? (
        <MapPinCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      ) : (
        <MapPinX className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      )}
      <span>
        {tr(state.serves ? 'Works in your area' : 'Does not usually work in your area')}
        {distance}
      </span>
    </p>
  );
}
