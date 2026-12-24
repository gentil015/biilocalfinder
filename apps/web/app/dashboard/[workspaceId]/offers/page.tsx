'use client';

import { use, useCallback, useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { businessApi, type SavedOffer } from '@/lib/business-api';
import { formatCurrency } from '@/lib/format';
import { useI18n } from '@/components/locale-provider';
import { LimitLine, useAction, useBusinessRules } from '@/components/business/use-business';
import { EmptyState, ErrorState, LoadingBlock, PageHeader } from '@/components/ui/page';
import { Sheet } from '@/components/ui/sheet';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { FieldLabel } from '@/components/ui/field-label';

export default function SavedOffersPage({ params }: { params: Promise<{ workspaceId: string }> }) {
  const { workspaceId } = use(params);
  const { translateMessage: tr } = useI18n();
  const rules = useBusinessRules(workspaceId);
  const { confirm, dialog } = useConfirm();
  const { busy, run, alert } = useAction();
  const [offers, setOffers] = useState<SavedOffer[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [editing, setEditing] = useState<SavedOffer | 'new' | null>(null);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      setOffers(await businessApi.savedOffers(workspaceId));
    } catch {
      setFailed(true);
    }
  }, [workspaceId]);
  useEffect(() => void load(), [load]);

  async function remove(offer: SavedOffer) {
    const ok = await confirm({
      title: `${tr('Delete')} "${offer.name}"?`,
      body: tr('Offers you already sent do not change.'),
      confirmLabel: tr('Delete'),
      cancelLabel: tr('Cancel'),
      destructive: true,
    });
    if (!ok) return;
    if (await run(offer.id, () => businessApi.deleteOffer(workspaceId, offer.id))) {
      await Promise.all([load(), rules.reload()]);
    }
  }

  return (
    <main className="page-narrow space-y-5 py-6 md:py-8">
      <PageHeader
        title="Saved offers"
        description="Write a price offer once, then use it again when you answer a request."
        actions={
          <button type="button" className="btn-primary" disabled={!rules.data || rules.full('saved_offers')} onClick={() => setEditing('new')}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            {tr('New saved offer')}
          </button>
        }
      />
      <LimitLine workspaceId={workspaceId} rules={rules} feature="saved_offers" />
      {alert}
      {failed ? (
        <ErrorState title="We could not load your saved offers." onRetry={() => void load()} />
      ) : !offers ? (
        <LoadingBlock />
      ) : offers.length === 0 ? (
        <EmptyState title="No saved offers yet" body="Good for jobs you price often, like a standard cleaning or a door lock change." />
      ) : (
        <ul className="surface-card divide-y divide-ink-200">
          {offers.map((offer) => (
            <li key={offer.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:p-5">
              <div className="min-w-0 flex-1">
                <p className="wrap-anywhere font-semibold text-ink-950">{offer.name}</p>
                <p className="mt-0.5 text-sm text-ink-600">
                  {[offer.price !== null ? formatCurrency(offer.price, 'RWF') : tr('No price yet'), offer.estimatedDuration].filter(Boolean).join(', ')}
                </p>
              </div>
              <div className="flex gap-2">
                <button type="button" className="btn-secondary btn-sm" onClick={() => setEditing(offer)}>{tr('Edit')}</button>
                <button type="button" className="btn-ghost btn-sm !text-danger-700" disabled={busy === offer.id} onClick={() => void remove(offer)}>
                  {tr('Delete')}
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {editing && (
        <OfferSheet
          offer={editing === 'new' ? null : editing}
          workspaceId={workspaceId}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            void load();
            void rules.reload();
          }}
        />
      )}
      {dialog}
    </main>
  );
}

function OfferSheet({ offer, workspaceId, onClose, onSaved }: { offer: SavedOffer | null; workspaceId: string; onClose: () => void; onSaved: () => void }) {
  const { translateMessage: tr } = useI18n();
  const { busy, run, alert } = useAction();
  const [form, setForm] = useState({
    name: offer?.name ?? '',
    price: offer?.price?.toString() ?? '',
    estimatedDuration: offer?.estimatedDuration ?? '',
    description: offer?.description ?? '',
    materials: offer?.materials ?? '',
    included: (offer?.includedItems ?? []).join('\n'),
    excluded: (offer?.excludedItems ?? []).join('\n'),
  });
  const set = (key: keyof typeof form) => (event: { target: { value: string } }) => setForm((old) => ({ ...old, [key]: event.target.value }));
  const lines = (text: string) => text.split('\n').map((line) => line.trim()).filter(Boolean).slice(0, 20);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    const data = {
      name: form.name,
      price: form.price === '' ? undefined : Number(form.price),
      estimatedDuration: form.estimatedDuration,
      description: form.description,
      materials: form.materials,
      includedItems: lines(form.included),
      excludedItems: lines(form.excluded),
    };
    const ok = await run('save', () => (offer ? businessApi.updateOffer(workspaceId, offer.id, data) : businessApi.createOffer(workspaceId, data)));
    if (ok) onSaved();
  }

  return (
    <Sheet
      title={tr(offer ? 'Edit saved offer' : 'New saved offer')}
      onClose={onClose}
      size="lg"
      footer={<button form="offer-form" className="btn-primary w-full" disabled={!!busy}>{tr(busy ? 'Saving…' : 'Save')}</button>}
    >
      <form id="offer-form" onSubmit={save} className="space-y-4">
        {alert}
        <div className="field">
          <FieldLabel htmlFor="offer-name" label={tr('Name (only you see it)')} required />
          <input id="offer-name" required maxLength={80} value={form.name} onChange={set('name')} placeholder={tr('e.g. Standard house cleaning')} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="field">
            <FieldLabel htmlFor="offer-price" label={`${tr('Price')} (RWF)`} optional />
            <input id="offer-price" type="number" min={0} inputMode="decimal" value={form.price} onChange={set('price')} />
          </div>
          <div className="field">
            <FieldLabel htmlFor="offer-duration" label={tr('Estimated duration')} optional />
            <input id="offer-duration" maxLength={100} value={form.estimatedDuration} onChange={set('estimatedDuration')} placeholder={tr('e.g. 2 days')} />
          </div>
        </div>
        <div className="field">
          <FieldLabel htmlFor="offer-message" label={tr('Message to the client')} optional />
          <textarea id="offer-message" rows={3} maxLength={2000} value={form.description} onChange={set('description')} />
        </div>
        <div className="field">
          <FieldLabel htmlFor="offer-materials" label={tr('Materials')} optional />
          <input id="offer-materials" maxLength={1000} value={form.materials} onChange={set('materials')} />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="field">
            <FieldLabel htmlFor="offer-included" label={tr("What's included")} optional />
            <textarea id="offer-included" rows={4} value={form.included} onChange={set('included')} aria-describedby="offer-lines" />
          </div>
          <div className="field">
            <FieldLabel htmlFor="offer-excluded" label={tr("What's NOT included")} optional />
            <textarea id="offer-excluded" rows={4} value={form.excluded} onChange={set('excluded')} aria-describedby="offer-lines" />
          </div>
        </div>
        <p id="offer-lines" className="hint">{tr('One item on each line, up to 20.')}</p>
      </form>
    </Sheet>
  );
}
