'use client';

import { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { useI18n } from '@/components/locale-provider';
import { FieldLabel } from '@/components/ui/field-label';
import { PageHeader } from '@/components/ui/page';
import { loadSavedAddresses, savedAddressText, storeSavedAddresses, type SavedAddress } from '@/lib/saved-addresses';

export default function SavedAddressesPage() {
  const { translateMessage: tr } = useI18n();
  const [items, setItems] = useState<SavedAddress[]>([]);
  const [label, setLabel] = useState('');
  const [address, setAddress] = useState('');
  const [failed, setFailed] = useState(false);

  useEffect(() => setItems(loadSavedAddresses()), []);

  function change(next: SavedAddress[]): boolean {
    const stored = storeSavedAddresses(next);
    setFailed(!stored);
    if (stored) setItems(next);
    return stored;
  }

  function add(event: React.FormEvent) {
    event.preventDefault();
    if (!label.trim() || !address.trim()) return;
    if (change([{ id: `${Date.now()}`, label: label.trim(), address: address.trim() }, ...items])) {
      setLabel('');
      setAddress('');
    }
  }

  return (
    <main className="page-narrow space-y-6 py-6 md:py-8">
      <PageHeader back={{ href: '/account', label: 'Account' }} title={tr('Saved addresses')} description={tr('Use them when you ask for help. They stay on this phone or computer.')} />
      {items.length > 0 && (
        <ul className="surface-card divide-y divide-ink-200">
          {items.map((item) => (
            <li key={item.id} className="flex items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-ink-950">{item.label}</p>
                <p className="text-sm text-ink-600">{savedAddressText(item)}</p>
              </div>
              <button
                type="button"
                className="icon-btn h-11 w-11"
                aria-label={`${tr('Remove')} ${item.label}`}
                onClick={() => change(items.filter((other) => other.id !== item.id))}
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={add} className="surface-card space-y-4 p-4">
        <div>
          <FieldLabel htmlFor="address-label" label={tr('Name of the place')} />
          <input id="address-label" className="input" required maxLength={40} placeholder={tr('Home')} value={label} onChange={(event) => setLabel(event.target.value)} />
        </div>
        <div>
          <FieldLabel htmlFor="address-text" label={tr('Where is it?')} />
          <input id="address-text" className="input" required maxLength={180} placeholder={tr('Area and city, e.g. Remera, Kigali')} value={address} onChange={(event) => setAddress(event.target.value)} />
        </div>
        {failed && <p className="alert alert-error" role="alert">{tr('This browser would not save the address.')}</p>}
        <button type="submit" className="btn-primary w-full">{tr('Save address')}</button>
      </form>
    </main>
  );
}
