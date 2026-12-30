'use client';

import { useState } from 'react';
import { PlaceInput } from '@/components/service-input';
import { ServiceChooser, useServiceChoice } from '@/components/service-chooser';
import { FieldLabel } from '@/components/ui/field-label';
import { adminProviderApplicationsApi, ApiError, locationsApi, type AdminProviderDetail } from '@/lib/api';

/** For a provider who finds setup hard: an admin fills it in on the phone. */
export function FinishSetupForm({ userId, provider, onDone }: { userId: string; provider: AdminProviderDetail; onDone: (message: string) => void }) {
  const [form, setForm] = useState({
    businessName: provider.businessName,
    phone: provider.phone ?? '',
    bio: provider.bio ?? '',
    place: provider.location?.label ?? provider.location?.city ?? '',
  });
  const already = provider.services.filter((offering: any) => offering.isActive);
  const choice = useServiceChoice({ taken: already.map((offering: any) => offering.service?.id) });
  const [agreed, setAgreed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function problem(): string | null {
    if (form.businessName.trim().length < 2) return 'Enter the name clients see.';
    if (!form.place.trim()) return 'Enter the place where they work.';
    if (choice.picked.length || !already.length) {
      const missing = choice.problem((text) => text);
      if (missing) return missing;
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
        services: choice.offerings(),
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

      <ServiceChooser choice={choice} />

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
