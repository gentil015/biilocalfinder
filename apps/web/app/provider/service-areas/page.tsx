'use client';

import { useI18n } from '@/components/locale-provider';
import { useEffect, useState } from 'react';
import { MapPin, Trash2, AlertCircle } from 'lucide-react';
import { providersApi, ApiError } from '@/lib/api';
import { ServiceAreaEditorMap } from '@/components/service-area-editor-map';
import { PageHeader, Panel, LoadingBlock, EmptyState } from '@/components/ui/page';

const DEFAULT_CENTER = { lat: -1.9441, lng: 30.0619 }; // Kigali

export default function ServiceAreasPage() {
  const { translateMessage: tr } = useI18n();
  const [areas, setAreas] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [label, setLabel] = useState('');
  const [center, setCenter] = useState(DEFAULT_CENTER);
  const [radiusKm, setRadiusKm] = useState(10);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState(false);

  const load = () => {
    setLoadError(false);
    return providersApi
      .getMe()
      .then((provider) => {
        setAreas(provider.serviceAreas ?? []);
        if (provider.location?.latitude != null) {
          setCenter({ lat: provider.location.latitude, lng: provider.location.longitude });
        }
      })
      .catch((err) => {
        setLoadError(true);
        setError(err instanceof ApiError ? err.message : 'Could not load your coverage areas');
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
  }, []);

  async function addArea() {
    if (!label.trim()) {
      setError('Give this area a name, e.g. "Kigali city"');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await providersApi.addServiceArea({ label: label.trim(), latitude: center.lat, longitude: center.lng, radiusKm });
      setLabel('');
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not add this area');
    } finally {
      setBusy(false);
    }
  }

  async function removeArea(id: string) {
    try {
      await providersApi.removeServiceArea(id);
      setAreas((prev) => prev.filter((a) => a.id !== id));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not remove this area');
    }
  }

  if (loading)
    return (
      <main className="page-narrow py-6 md:py-10">
        <LoadingBlock label={tr("Loading coverage areas…")} />
      </main>
    );

  if (loadError)
    return (
      <main className="page-narrow py-6 md:py-10">
        <EmptyState
          icon={AlertCircle}
          title={tr("We couldn’t load your coverage areas")}
          body={tr("Check your connection and try again.")}
          action={
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                void load();
              }}
              className="btn-primary btn-sm"
            >
              {tr("Try again")}
            </button>
          }
        />
      </main>
    );

  return (
    <main className="page-narrow py-6 md:py-10">
      <PageHeader
        title={tr("Where you work")}
        description={tr("Clients inside these areas can find you, even when you are based elsewhere.")}
      />

      {areas.length > 0 && (
        <Panel title={tr("Your areas")} className="mb-6" bodyClassName="px-4 sm:px-5">
          <ul className="divide-y divide-ink-200">
            {areas.map((a) => (
              <li key={a.id} className="flex min-h-14 items-center gap-3">
                <span className="min-w-0 flex-1 font-semibold text-ink-950">{a.label}</span>
                <span className="tabular text-md text-ink-700">{a.radiusKm} {tr('km')}</span>
                <button onClick={() => removeArea(a.id)} className="icon-btn" aria-label={`${tr('Remove')} ${a.label}`}>
                  <Trash2 className="h-[18px] w-[18px]" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      {areas.length === 0 && (
        <EmptyState
          icon={MapPin}
          title={tr("No areas yet")}
          body={tr('Add the places you travel to, so clients there can find you.')}
        />
      )}

      <Panel title={tr("Add an area")} className="mt-6">
        <div className="field">
          <label htmlFor="area-label" className="label">
            {tr("Area name")}
          </label>
          <input
            id="area-label"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder={tr("e.g. Kigali city or Musanze district")}
          />
        </div>

        <p className="mt-4 mb-2 text-sm text-ink-600">{tr("Drag the pin, or click the map, to set the center.")}</p>
        <div className="overflow-hidden rounded-lg border border-ink-200">
          <ServiceAreaEditorMap center={center} radiusKm={radiusKm} onCenterChange={setCenter} />
        </div>

        <div className="field mt-4">
          <label htmlFor="area-radius" className="label">
            {tr("Radius:")} <span className="tabular">{radiusKm} {tr("km")}</span>
          </label>
          <input
            id="area-radius"
            type="range"
            min={1}
            max={100}
            value={radiusKm}
            onChange={(e) => setRadiusKm(Number(e.target.value))}
          />
        </div>

        {error && (
          <p className="error-text" role="alert">
            <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
            {tr(error)}
          </p>
        )}

        <button onClick={addArea} disabled={busy} className="btn-primary mt-5 w-full">
          {tr(busy ? 'Adding…' : 'Add this area')}
        </button>
      </Panel>
    </main>
  );
}