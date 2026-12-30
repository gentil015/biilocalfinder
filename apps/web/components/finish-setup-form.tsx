'use client';

import { useEffect, useMemo, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { DynamicAttributeForm } from '@/components/attributes/dynamic-attribute-form';
import { needsAmount, PriceFields, type PriceType } from '@/components/price-fields';
import { PlaceInput } from '@/components/service-input';
import { FieldLabel } from '@/components/ui/field-label';
import { SearchablePicker } from '@/components/ui/searchable-picker';
import { adminProviderApplicationsApi, ApiError, categoriesApi, locationsApi, servicesApi, type AdminProviderDetail } from '@/lib/api';

interface Row {
  key: number;
  serviceId: string;
  priceType: PriceType;
  amount: string;
  attributes: any[];
  answers: Record<string, any>;
}

let lastKey = 0;
const newRow = (): Row => ({ key: ++lastKey, serviceId: '', priceType: 'STARTING_FROM', amount: '', attributes: [], answers: {} });

/** For a provider who finds setup hard: an admin fills it in on the phone. */
export function FinishSetupForm({ userId, provider, onDone }: { userId: string; provider: AdminProviderDetail; onDone: (message: string) => void }) {
  const [services, setServices] = useState<any[] | null>(null);
  const [form, setForm] = useState({
    businessName: provider.businessName,
    phone: provider.phone ?? '',
    bio: provider.bio ?? '',
    place: provider.location?.label ?? provider.location?.city ?? '',
  });
  const already = provider.services.filter((offering: any) => offering.isActive);
  const [rows, setRows] = useState<Row[]>(() => (already.length ? [] : [newRow()]));
  const [agreed, setAgreed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    servicesApi.list().then(setServices).catch(() => setServices([]));
  }, []);
  const options = useMemo(() => (services ?? []).map((item) => ({ value: item.id, label: item.name, group: item.category?.name })), [services]);
  const change = (key: number, patch: Partial<Row>) => setRows((now) => now.map((row) => (row.key === key ? { ...row, ...patch } : row)));

  function choose(key: number, serviceId: string) {
    change(key, { serviceId, attributes: [], answers: {} });
    const categoryId = services?.find((item) => item.id === serviceId)?.categoryId;
    if (!categoryId) return;
    categoriesApi
      .attributes(categoryId)
      .then((list) => {
        const attributes = list.filter((item: any) => item.isRequired);
        setRows((now) => now.map((row) => (row.key === key && row.serviceId === serviceId ? { ...row, attributes } : row)));
      })
      .catch(() => undefined);
  }

  function problem(): string | null {
    if (form.businessName.trim().length < 2) return 'Enter the name clients see.';
    if (!form.place.trim()) return 'Enter the place where they work.';
    if (rows.length === 0 && already.length === 0) return 'Add at least one service.';
    for (const [index, row] of rows.entries()) {
      if (!row.serviceId) return `Choose service ${index + 1}, or remove it.`;
      if (rows.findIndex((other) => other.serviceId === row.serviceId) !== index) return 'Add each service only once.';
      if (needsAmount(row.priceType) && !(Number(row.amount) > 0)) return `Enter the price of service ${index + 1}, or choose "Agree with the client".`;
      const missing = row.attributes.find((item) => row.answers[item.id] == null || row.answers[item.id] === '');
      if (missing) return `Service ${index + 1}: please answer "${missing.name}".`;
    }
    if (!agreed) return 'Ask the provider first, then tick the box.';
    return null;
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const message = problem();
    setError(message);
    if (message) return;
    setSaving(true);
    try {
      const label = form.place.trim();
      const [place] = await locationsApi.search(label);
      if (!place) throw new ApiError('We could not find that place. Try the city name.', 400);
      const name = form.businessName.trim();
      const { online } = await adminProviderApplicationsApi.finishSetup(userId, {
        agreed,
        businessName: name,
        phone: form.phone.trim(),
        bio: form.bio.trim(),
        services: rows.map((row) => ({
          serviceId: row.serviceId,
          priceType: row.priceType,
          basePrice: needsAmount(row.priceType) ? Number(row.amount) : null,
          attributeValues: row.answers,
        })),
        location: { latitude: place.latitude, longitude: place.longitude, city: place.city || label, label },
      });
      onDone(
        online
          ? `${name} is online. Clients can find them now. Ask them to add photos.`
          : `${name} is ready. Approve them in Provider applications to put them online.`,
      );
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save. Try again.');
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-5">
      <p className="max-w-xl text-sm text-ink-600">Call them and write only what they tell you. They can change all of it later.</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <FieldLabel htmlFor="setup-name" label="Name clients see" />
          <input id="setup-name" maxLength={150} value={form.businessName} onChange={(event) => setForm({ ...form, businessName: event.target.value })} />
        </div>
        <div>
          <FieldLabel htmlFor="setup-phone" label="Phone number" optional />
          <input id="setup-phone" type="tel" maxLength={30} value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} />
        </div>
      </div>
      <div>
        <FieldLabel htmlFor="setup-bio" label="About their work" optional />
        <textarea id="setup-bio" rows={2} maxLength={2000} placeholder="e.g. Plumber for 8 years. Homes and shops." value={form.bio} onChange={(event) => setForm({ ...form, bio: event.target.value })} />
      </div>
      <div>
        <FieldLabel htmlFor="setup-place" label="Where do they work from?" />
        <PlaceInput id="setup-place" value={form.place} onChange={(place) => setForm({ ...form, place })} />
      </div>

      {already.length > 0 && (
        <p className="text-sm text-ink-700">Already added: {already.map((offering: any) => offering.title || offering.service?.name).join(', ')}</p>
      )}
      {rows.map((row, index) => (
        <fieldset key={row.key} className="space-y-4 rounded-2xl border border-ink-200 p-4">
          <legend className="px-1 text-sm font-semibold text-ink-900">Service {index + 1}</legend>
          <SearchablePicker
            id={`setup-service-${row.key}`}
            options={options}
            findMore={servicesApi.idsFor}
            value={row.serviceId}
            onChange={(serviceId) => choose(row.key, serviceId)}
            placeholder={services ? 'Choose a service' : 'Loading services…'}
            searchPlaceholder="Search services…"
            emptyLabel="No matching service"
          />
          <PriceFields
            id={`setup-price-${row.key}`}
            type={row.priceType}
            amount={row.amount}
            onType={(priceType) => change(row.key, { priceType })}
            onAmount={(amount) => change(row.key, { amount })}
          />
          <DynamicAttributeForm
            attributes={row.attributes}
            values={row.answers}
            onChange={(id, value) => setRows((now) => now.map((item) => (item.key === row.key ? { ...item, answers: { ...item.answers, [id]: value } } : item)))}
          />
          {(rows.length > 1 || already.length > 0) && (
            <button type="button" onClick={() => setRows((now) => now.filter((item) => item.key !== row.key))} className="btn-secondary btn-sm">
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Remove service {index + 1}
            </button>
          )}
        </fieldset>
      ))}
      {rows.length < 10 && (
        <button type="button" onClick={() => setRows((now) => [...now, newRow()])} className="btn-secondary btn-sm">
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Add another service
        </button>
      )}

      <label className="flex cursor-pointer items-start gap-3 text-sm text-ink-900">
        <input type="checkbox" checked={agreed} onChange={(event) => setAgreed(event.target.checked)} className="mt-0.5 h-5 w-5 shrink-0" />
        <span>The provider told me these details and agreed that I put them online.</span>
      </label>
      {error && <p className="alert alert-error" role="alert">{error}</p>}
      <button type="submit" disabled={saving} className="btn-primary">
        {saving ? 'Saving…' : 'Finish setup'}
      </button>
    </form>
  );
}
