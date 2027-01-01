'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from '@/components/link';
import { Clock, Package, Pencil, Plus, Trash2, X } from 'lucide-react';
import { ApiError, offeringsApi, subscriptionsApi, getActiveWorkspaceId } from '@/lib/api';
import { isGeneral } from '@/components/service-chooser';
import { PriceFields, needsAmount, type PriceType } from '@/components/price-fields';
import { OfferingPriceLabel } from '@/components/pricing';
import { useI18n } from '@/components/locale-provider';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { useDialogA11y } from '@/components/ui/use-dialog-a11y';
import { EmptyState, LoadingBlock, PageHeader, ErrorState } from '@/components/ui/page';

export default function MyServicesPage() {
  const { translateMessage: tr } = useI18n();
  const { confirm, dialog } = useConfirm();
  const [offerings, setOfferings] = useState<any[] | null>(null);
  const [usage, setUsage] = useState<any | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [highlightId, setHighlightId] = useState<string | null>(null);
  const [editing, setEditing] = useState<any | null>(null);

  const load = useCallback(() => {
    setError(null);
    offeringsApi.mine().then(setOfferings).catch(() => setError('Unable to load your services'));
    // Plan usage is a helpful extra; the page works without it.
    subscriptionsApi.usage().then(setUsage).catch(() => setUsage(null));
  }, []);
  useEffect(() => load(), [load]);
  // The assistant links here with the service it is talking about.
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('offeringId');
    if (!id || !offerings) return;
    setHighlightId(id);
    document.getElementById(`service-${id}`)?.scrollIntoView({ block: 'center' });
  }, [offerings]);

  async function remove(offering: any) {
    const sure = await confirm({
      title: tr('Remove this service?'),
      body: `${offering.title || offering.service?.name}. ${tr('Clients will no longer find you for it. Jobs you already agreed are not affected.')}`,
      confirmLabel: tr('Remove'),
      destructive: true,
    });
    if (!sure) return;
    try {
      await offeringsApi.remove(offering.id);
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not remove this service');
    }
  }

  const limit = usage?.maxActiveServices ?? null;
  const full = limit != null && usage.remainingServiceSlots === 0;
  const workspaceId = getActiveWorkspaceId();
  const billingHref = workspaceId ? `/dashboard/${workspaceId}/billing` : '/dashboard';

  return (
    <main className="page-narrow py-6 md:py-10">
      <PageHeader
        title={tr('Services & prices')}
        description={tr('What clients can ask you for, and your prices.')}
        actions={
          !full && (
            <Link href="/provider/offerings/new" className="btn-primary">
              <Plus className="h-4 w-4" aria-hidden="true" />
              {tr('Add a service')}
            </Link>
          )
        }
      />

      {limit != null && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-lg bg-home-mist px-4 py-3 text-sm text-ink-800">
          <span>
            <strong>
              {usage.publishedServices} / {limit}
            </strong>{' '}
            {tr('services used on your plan')}
          </span>
          {full && (
            <Link href={billingHref} className="btn-primary btn-sm">
              {tr('Get more services')}
            </Link>
          )}
        </div>
      )}

      {error && (
        <ErrorState className="mb-5" title={error} onRetry={load} />
      )}
      {!offerings && !error && <LoadingBlock label={tr('Loading your services…')} />}

      {offerings?.length === 0 && (
        <EmptyState
          icon={Package}
          title={tr('No services yet')}
          body={tr('Add what you do so clients can find you and ask for a price.')}
          action={<Link href="/provider/offerings/new" className="btn-primary">{tr('Add a service')}</Link>}
        />
      )}

      <ul className="space-y-3">
        {offerings?.map((offering) => {
          const name = offering.title || offering.service?.name;
          return (
            <li key={offering.id} id={`service-${offering.id}`} className={`surface-card p-4 sm:flex sm:items-center sm:gap-5 sm:p-5 ${highlightId === offering.id ? 'ring-2 ring-brand-400' : ''}`}>
              <div className="min-w-0 flex-1">
                <h2 className="font-semibold text-ink-950">{name}</h2>
                {offering.awaitingApproval && (
                  <p className="mt-1 flex items-start gap-1.5 text-sm font-medium text-ink-700">
                    <Clock className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    {offering.needsPermit ? (
                      <Link href="/provider/permit" className="text-link">{tr('Hidden. Send your permit to show it.')}</Link>
                    ) : (
                      tr('Waiting for approval. Clients cannot see it yet.')
                    )}
                  </p>
                )}
                <p className="mt-0.5 font-semibold text-brand-700"><OfferingPriceLabel offering={offering} /></p>
                {isGeneral(offering.service) && (
                  <p className="mt-1.5 text-sm text-ink-600">
                    {tr('Clients find you for all work of this kind.')}{' '}
                    {!full && <Link href="/provider/offerings/new" className="text-link">{tr('Choose exact services')}</Link>}
                  </p>
                )}
                {offering.description && <p className="mt-1.5 line-clamp-2 text-sm text-ink-600">{offering.description}</p>}
              </div>
              <div className="mt-3 flex gap-2 sm:mt-0">
                <button type="button" onClick={() => setEditing(offering)} className="btn-secondary flex-1 sm:flex-none">
                  <Pencil className="h-4 w-4" aria-hidden="true" />
                  {tr('Edit')}
                </button>
                <button
                  type="button"
                  onClick={() => void remove(offering)}
                  aria-label={`${tr('Remove')} ${name}`}
                  className="icon-btn h-11 w-11 rounded-lg"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </li>
          );
        })}
      </ul>

      {editing && (
        <EditServiceDialog
          offering={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            load();
          }}
        />
      )}
      {dialog}
    </main>
  );
}

function EditServiceDialog({ offering, onClose, onSaved }: { offering: any; onClose: () => void; onSaved: () => void }) {
  const { translateMessage: tr } = useI18n();
  const ref = useDialogA11y<HTMLFormElement>(true, onClose);
  const [priceType, setPriceType] = useState<PriceType>(offering.priceType ?? 'FIXED');
  const [price, setPrice] = useState(offering.basePrice != null ? String(Number(offering.basePrice)) : '');
  const [description, setDescription] = useState(offering.description ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const needsPrice = needsAmount(priceType);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    if (needsPrice && !(Number(price) > 0)) {
      setError(tr('Enter a price above zero.'));
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await offeringsApi.update(offering.id, {
        priceType,
        basePrice: needsPrice ? Number(price) : null,
        description: description.trim(),
      });
      onSaved();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : tr('Could not save. Try again.'));
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-home-forest/60 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="edit-service-title">
      <form
        ref={ref}
        tabIndex={-1}
        onSubmit={save}
        noValidate
        className="max-h-[92dvh] w-full max-w-lg space-y-5 overflow-y-auto rounded-t-3xl bg-surface p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] outline-none sm:rounded-lg sm:p-6"
      >
        <div className="flex items-start justify-between gap-3">
          <h2 id="edit-service-title" className="card-title">{offering.title || offering.service?.name}</h2>
          <button type="button" onClick={onClose} aria-label={tr('Close')} className="icon-btn -mr-2 -mt-2 h-11 w-11 rounded-lg">
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>
        <PriceFields type={priceType} amount={price} currency={offering.currency} onType={setPriceType} onAmount={setPrice} />
        <label className="block text-sm font-semibold text-ink-900">
          <span className="mb-1.5 block">{tr('What is included?')}</span>
          <textarea rows={4} value={description} onChange={(event) => setDescription(event.target.value)} />
        </label>
        {error && <p className="error-text" role="alert">{error}</p>}
        <button type="submit" disabled={saving} className="btn-primary min-h-12 w-full">
          {saving ? tr('Saving…') : tr('Save')}
        </button>
      </form>
    </div>
  );
}
