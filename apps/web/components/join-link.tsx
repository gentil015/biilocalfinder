'use client';

import { useEffect, useMemo, useState } from 'react';
import { PlaceInput } from '@/components/service-input';
import { Panel } from '@/components/ui/page';
import { SearchablePicker } from '@/components/ui/searchable-picker';
import { servicesApi } from '@/lib/api';
import { SITE_URL } from '@/lib/seo';

/** Fills in part of the sign-up for a provider. They check it, add photos and choose the password themselves. */
export function JoinLinkMaker() {
  const [services, setServices] = useState<any[]>([]);
  const [form, setForm] = useState({ name: '', service: '', place: '', price: '' });
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    servicesApi.list().then(setServices, () => undefined);
  }, []);
  const options = useMemo(() => services.map((item) => ({ value: item.id, label: item.name, group: item.category?.name })), [services]);
  const update = (patch: Partial<typeof form>) => {
    setForm((now) => ({ ...now, ...patch }));
    setCopied(false);
  };
  const link = `${SITE_URL}/join#${new URLSearchParams(Object.entries(form).filter(([, value]) => value.trim()))}`;
  return (
    <Panel title="Prepare a sign-up for a provider" description="Ask the provider first. They open the link, check it, add photos and choose their own password." className="mt-8">
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block"><span className="label mb-1.5 block">Their name</span><input maxLength={80} value={form.name} onChange={(event) => update({ name: event.target.value })} /></label>
        <div>
          <label htmlFor="join-service" className="label mb-1.5 block">Service</label>
          <SearchablePicker id="join-service" options={options} value={form.service} onChange={(service) => update({ service })} placeholder="Choose a service" searchPlaceholder="Search services…" emptyLabel="No matching service" />
        </div>
        <div><label htmlFor="join-place" className="label mb-1.5 block">City</label><PlaceInput id="join-place" value={form.place} onChange={(place) => update({ place })} /></div>
        <label className="block"><span className="label mb-1.5 block">Starting price (RWF)</span><input type="number" min={1} inputMode="numeric" value={form.price} onChange={(event) => update({ price: event.target.value })} /></label>
      </div>
      <button type="button" className="btn-primary mt-4" onClick={() => navigator.clipboard.writeText(link).then(() => setCopied(true), () => undefined)}>{copied ? 'Copied' : 'Copy the link'}</button>
    </Panel>
  );
}
