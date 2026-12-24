'use client';

import { useEffect, useId, useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import { BookmarkPlus } from 'lucide-react';
import { categoriesApi, servicesApi, savedSearchesApi, ApiError } from '@/lib/api';
import { categoryGroups, type CategoryNode } from '@/lib/categories';
import { SearchablePicker, type SearchableOption } from '@/components/ui/searchable-picker';
import { useAuth } from '@/components/auth-provider';
import { useI18n } from '@/components/locale-provider';
import { Sheet } from '@/components/ui/sheet';

export function SaveSearchButton({ className = 'btn-secondary' }: { className?: string }) {
  const { translateMessage: tr } = useI18n();
  const router = useRouter();
  // Auth state comes from context, not isLoggedIn(). isLoggedIn() reads
  // localStorage, which is empty on the server and populated on the client's
  // first render — so gating render on it made the server emit `null` while
  // the client emitted a <button>, which React reports as a hydration
  // mismatch. `loading` is true on the server and until the session probe
  // settles, so the first client render matches the server and the button
  // appears once the real session is known.
  const { user, loading } = useAuth();
  const [open, setOpen] = useState(false);
  const [categories, setCategories] = useState<CategoryNode[]>([]);
  const [services, setServices] = useState<any[]>([]);
  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [serviceId, setServiceId] = useState('');
  const [city, setCity] = useState('');
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const nameId = useId();
  const categoryIdField = useId();
  const serviceIdField = useId();
  const cityId = useId();

  useEffect(() => {
    if (open && categories.length === 0) {
      categoriesApi.tree().then(setCategories).catch(() => setCategories([]));
    }
  }, [open, categories.length]);

  useEffect(() => {
    if (categoryId) {
      servicesApi.list(categoryId).then(setServices).catch(() => setServices([]));
    } else {
      setServices([]);
    }
    setServiceId('');
  }, [categoryId]);

  const categoryOptions = useMemo<SearchableOption[]>(
    () => [
      { value: '', label: tr('Any category') },
      ...categoryGroups(categories).flatMap((group) =>
        group.options.map((option) => ({
          value: option.id,
          label: option.name,
          group: group.group,
        })),
      ),
    ],
    [categories, tr],
  );

  const serviceOptions = useMemo<SearchableOption[]>(
    () => [
      { value: '', label: tr('Any service in this category') },
      ...services.map((service) => ({ value: service.id, label: service.name })),
    ],
    [services, tr],
  );

  if (loading) return null;
  if (!user) {
    return (
      <button
        type="button"
        onClick={() => router.push(`/login?next=${encodeURIComponent(window.location.pathname + window.location.search)}`)}
        className={className}
      >
        <BookmarkPlus className="h-5 w-5" aria-hidden="true" />
        {tr('Save search')}
      </button>
    );
  }

  async function submit() {
    if (!name.trim()) {
      setError('Give this search a name');
      return;
    }
    if (!categoryId && !city.trim()) {
      setError('Pick a category or a city');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await savedSearchesApi.create({
        name: name.trim(),
        categoryId: categoryId || undefined,
        serviceId: serviceId || undefined,
        city: city.trim() || undefined,
        verifiedOnly,
      });
      setDone(true);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save this search');
    } finally {
      setBusy(false);
    }
  }

  function close() {
    setOpen(false);
    if (!done) return;
    setDone(false);
    setName('');
    setCategoryId('');
    setCity('');
    setVerifiedOnly(false);
  }

  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={className}>
        <BookmarkPlus className="h-5 w-5" aria-hidden="true" /> {tr('Save search')}
      </button>

      {open && (
        <Sheet
          title={tr('Save this search')}
          onClose={close}
          footer={
            done ? (
              <button type="button" onClick={close} className="btn-primary w-full">
                {tr('Close')}
              </button>
            ) : (
              <button type="button" onClick={submit} disabled={busy} aria-busy={busy} className="btn-primary w-full">
                {busy ? tr('Saving…') : tr('Save search')}
              </button>
            )
          }
        >
          {done ? (
            <p className="alert alert-success" role="status">
              {tr('Saved. We will tell you when a new provider matches.')}
            </p>
          ) : (
            <div className="space-y-4">
              <p className="body-text">{tr('We will tell you when a new provider matches.')}</p>
              <div className="field">
                <label htmlFor={nameId} className="label">{tr('Name')}</label>
                <input id={nameId} value={name} onChange={(e) => setName(e.target.value)} placeholder={tr('e.g. Wedding photographers in Kigali')} />
              </div>
              <div className="field">
                <label htmlFor={categoryIdField} className="label">{tr('Category')}</label>
                <SearchablePicker
                  id={categoryIdField}
                  options={categoryOptions}
                  value={categoryId}
                  onChange={setCategoryId}
                  placeholder={tr('Any category')}
                  searchPlaceholder={tr('Search categories…')}
                  emptyLabel={tr('No matching category')}
                />
              </div>
              {services.length > 0 && (
                <div className="field">
                  <label htmlFor={serviceIdField} className="label">{tr('Service')}</label>
                  <SearchablePicker
                    id={serviceIdField}
                    options={serviceOptions}
                    value={serviceId}
                    onChange={setServiceId}
                    placeholder={tr('Any service in this category')}
                    searchPlaceholder={tr('Search services…')}
                    emptyLabel={tr('No matching service')}
                  />
                </div>
              )}
              <div className="field">
                <label htmlFor={cityId} className="label">{tr('City')}</label>
                <input id={cityId} value={city} onChange={(e) => setCity(e.target.value)} placeholder={tr('e.g. Kigali')} />
              </div>
              <label className="check-row">
                <input type="checkbox" checked={verifiedOnly} onChange={(e) => setVerifiedOnly(e.target.checked)} />
                <span>{tr('Verified providers only')}</span>
              </label>
              {error && (
                <div className="alert alert-error" role="alert">
                  {tr(error)}
                </div>
              )}
            </div>
          )}
        </Sheet>
      )}
    </>
  );
}
