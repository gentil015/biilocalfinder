'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { MapPin, Plus, Trash2 } from 'lucide-react';
import { EmptyState, PageHeader } from '@/components/ui/page';
import { useI18n } from '@/components/locale-provider';

type SavedAddress = {
  id: string;
  label: string;
  address: string;
  city?: string;
  notes?: string;
};

const KEY = 'bii_saved_addresses_v1';

function load(): SavedAddress[] {
  if (typeof window === 'undefined') return [];
  try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; }
}
function save(items: SavedAddress[]) {
  localStorage.setItem(KEY, JSON.stringify(items));
}

export default function SavedAddressesPage() {
  const { t } = useI18n();
  const [items, setItems] = useState<SavedAddress[]>([]);
  const [label, setLabel] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [notes, setNotes] = useState('');

  useEffect(() => { setItems(load()); }, []);

  function add(e: React.FormEvent) {
    e.preventDefault();
    if (!label.trim() || !address.trim()) return;
    const next = [{ id: crypto.randomUUID(), label: label.trim(), address: address.trim(), city: city.trim() || undefined, notes: notes.trim() || undefined }, ...items];
    setItems(next); save(next);
    setLabel(''); setAddress(''); setCity(''); setNotes('');
  }
  function remove(id: string) {
    const next = items.filter((i) => i.id !== id);
    setItems(next); save(next);
  }

  return (
    <main className="page-narrow py-6 md:py-8">
      <PageHeader
        eyebrow={t('nav.account' as any) || 'Account'}
        title="Saved addresses"
        description="Save places you use often for faster booking and requests. Stored on this device for now."
        actions={<Link href="/account" className="btn-secondary btn-sm">Back to account</Link>}
      />

      <form onSubmit={add} className="surface-card mb-6 p-5">
        <h2 className="text-base font-bold text-ink-950">Add address</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="addr-label">Label</label>
            <input id="addr-label" className="input" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Home, Office..." required />
          </div>
          <div>
            <label className="label" htmlFor="addr-city">City / area (optional)</label>
            <input id="addr-city" className="input" value={city} onChange={(e) => setCity(e.target.value)} placeholder="Kigali" />
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="addr-address">Address</label>
            <input id="addr-address" className="input" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Street, landmark, or directions" required />
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="addr-notes">Notes (optional)</label>
            <input id="addr-notes" className="input" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Gate code, landmark details..." />
          </div>
        </div>
        <div className="mt-4">
          <button type="submit" className="btn-primary btn-sm"><Plus className="h-4 w-4" /> Save address</button>
        </div>
      </form>

      {items.length === 0 ? (
        <EmptyState icon={MapPin} title="No saved addresses" body="Add a home, office, or common service location to reuse later." />
      ) : (
        <ul className="space-y-3">
          {items.map((item) => (
            <li key={item.id} className="surface-card flex items-start justify-between gap-4 p-4">
              <div className="min-w-0">
                <p className="font-semibold text-ink-950">{item.label}</p>
                <p className="mt-1 text-sm text-ink-700">{item.address}{item.city ? `, ${item.city}` : ''}</p>
                {item.notes ? <p className="mt-1 text-xs text-ink-500">{item.notes}</p> : null}
              </div>
              <button type="button" className="icon-btn h-9 w-9 text-ink-500 hover:text-red-600" aria-label={`Delete ${item.label}`} onClick={() => remove(item.id)}>
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
