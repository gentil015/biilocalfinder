'use client';

import { useI18n } from '@/components/locale-provider';
import { useEffect, useId, useState } from 'react';
import { ChevronDown, Paperclip, Plus, X } from 'lucide-react';
import { ApiError, getActiveWorkspaceId, getActiveWorkspaceRole, quotesApi } from '@/lib/api';
import { businessApi, type SavedOffer } from '@/lib/business-api';
import { useBusinessRules } from '@/components/business/use-business';
import { FieldLabel } from '@/components/ui/field-label';

function ListEditor({
  label,
  placeholder,
  items,
  setItems,
}: {
  label: string;
  placeholder: string;
  items: string[];
  setItems: (items: string[]) => void;
}) {
  const { translateMessage: tr, t } = useI18n();
  const [draft, setDraft] = useState('');
  const inputId = useId();
  const hintId = `${inputId}-hint`;

  function add() {
    const trimmed = draft.trim();
    if (!trimmed || items.length >= 20) return;
    setItems([...items, trimmed]);
    setDraft('');
  }

  return (
    <div className="field">
      <FieldLabel htmlFor={inputId} label={label} optional />

      <div className="flex items-start gap-2">
        <input
          id={inputId}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              add();
            }
          }}
          placeholder={placeholder}
          aria-describedby={hintId}
        />
        <button type="button" onClick={add} disabled={items.length >= 20} className="btn-secondary shrink-0">
          <Plus className="h-4 w-4" aria-hidden="true" />
          {tr('Add')}
        </button>
      </div>

      <p id={hintId} className="hint">
        {items.length > 0
          ? t('provider.quote.addedCount', { count: items.length })
          : tr('Type an item and press Enter. Up to 20 per list.')}
      </p>

      {items.length > 0 && (
        <ul className="mt-2.5 flex flex-wrap gap-1.5">
          {items.map((item, i) => (
            <li key={i} className="chip max-w-full py-1 pl-2.5 pr-1">
              <span className="min-w-0 truncate">{item}</span>
              <button
                type="button"
                onClick={() => setItems(items.filter((_, j) => j !== i))}
                aria-label={`${tr('Remove')} ${item}`}
                className="icon-btn -my-1 -mr-1"
              >
                <X className="h-3 w-3" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

type QuotedRequest = {
  id: string;
  preferredDate?: string | null;
  locationNote?: string | null;
  location?: { name?: string | null } | null;
  serviceOffering?: { currency?: string | null } | null;
};

/** `inChat`: shown in a sheet that already has its own title and frame. */
export function SendQuoteForm({ request, inChat, onSent }: { request: QuotedRequest; inChat?: boolean; onSent: () => void }) {
  const { t, translateMessage: tr } = useI18n();
  // The API records RWF when none is given, so always show which currency it is.
  const currency = request.serviceOffering?.currency || 'RWF';
  const today = new Date().toLocaleDateString('en-CA');
  const [price, setPrice] = useState('');
  const [estimatedDuration, setEstimatedDuration] = useState('');
  // The client already said when and where; the provider only changes what is different.
  const asked = request.preferredDate?.slice(0, 10) ?? '';
  const [proposedDate, setProposedDate] = useState(asked >= today ? asked : '');
  const [place, setPlace] = useState((request.locationNote?.trim() || request.location?.name || '').slice(0, 200));
  const [expiresAt, setExpiresAt] = useState('');
  const [description, setDescription] = useState('');
  const [materials, setMaterials] = useState('');
  const [includedItems, setIncludedItems] = useState<string[]>([]);
  const [excludedItems, setExcludedItems] = useState<string[]>([]);
  const [attachments, setAttachments] = useState<{ storageKey: string; fileName: string }[]>([]);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Saved offers fill the form; the provider still checks it before sending.
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);
  const [saved, setSaved] = useState<SavedOffer[]>([]);
  const [saveAs, setSaveAs] = useState('');
  const [saveNote, setSaveNote] = useState<{ ok: boolean; text: string } | null>(null);
  const rules = useBusinessRules(workspaceId);
  useEffect(() => {
    const id = getActiveWorkspaceId();
    setWorkspaceId(id);
    // The form works without them, so a failure here only hides the list.
    if (id) businessApi.savedOffers(id).then(setSaved).catch(() => setSaved([]));
  }, []);
  const mayManage = getActiveWorkspaceRole() !== 'MEMBER';

  function fillFrom(id: string) {
    const offer = saved.find((item) => item.id === id);
    if (!offer) return;
    setPrice(offer.price === null || currency !== 'RWF' ? '' : String(offer.price));
    setEstimatedDuration(offer.estimatedDuration ?? '');
    setDescription(offer.description ?? '');
    setMaterials(offer.materials ?? '');
    setIncludedItems(offer.includedItems);
    setExcludedItems(offer.excludedItems);
  }

  async function saveForLater() {
    if (!workspaceId) return;
    setSaveNote(null);
    try {
      const offer = await businessApi.createOffer(workspaceId, {
        name: saveAs,
        price: currency === 'RWF' && price ? Number(price) : undefined,
        estimatedDuration,
        description,
        materials,
        includedItems,
        excludedItems,
      });
      setSaved((all) => [...all, offer]);
      setSaveAs('');
      setSaveNote({ ok: true, text: 'Saved. Find it in Saved offers.' });
      void rules.reload();
    } catch (err) {
      setSaveNote({ ok: false, text: err instanceof ApiError ? err.message : 'Could not save' });
    }
  }

  const priceId = useId();
  const durationId = useId();
  const proposedDateId = useId();
  const placeId = useId();
  const expiresAtId = useId();
  const descriptionId = useId();
  const materialsId = useId();
  const fileId = useId();

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setUploading(true);
    setError(null);
    try {
      const remaining = 5 - attachments.length;
      const toUpload = Array.from(files).slice(0, remaining);
      const uploaded = await Promise.all(toUpload.map((f) => quotesApi.uploadAttachment(f)));
      setAttachments((prev) => [...prev, ...uploaded]);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not upload attachment');
    } finally {
      setUploading(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await quotesApi.create({
        requestId: request.id,
        price: Number(price),
        currency: currency || undefined,
        estimatedDuration: estimatedDuration || undefined,
        proposedDate: proposedDate || undefined,
        place: place.trim() || undefined,
        expiresAt: expiresAt || undefined,
        description: description || undefined,
        materials: materials || undefined,
        includedItems: includedItems.length ? includedItems : undefined,
        excludedItems: excludedItems.length ? excludedItems : undefined,
        attachments: attachments.map((a) => ({ storageKey: a.storageKey, fileName: a.fileName })),
      });
      onSent();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not send quote');
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className={inChat ? 'space-y-5' : 'surface-card space-y-5 p-5 sm:p-6'}>
      <div>
        {!inChat && <h2 className="card-title">{tr('Send my price')}</h2>}
        <p className="hint">{tr(inChat ? 'The client can accept it here in the chat. Then the booking is made.' : 'The client compares offers and picks one. They pay you directly.')}</p>
      </div>

      {saved.length > 0 && (
        <div className="field">
          <FieldLabel htmlFor={`${priceId}-saved`} label={tr('Start from a saved offer')} optional />
          <select id={`${priceId}-saved`} defaultValue="" onChange={(e) => fillFrom(e.target.value)}>
            <option value="">{tr('Choose…')}</option>
            {saved.map((offer) => <option key={offer.id} value={offer.id}>{offer.name}</option>)}
          </select>
        </div>
      )}

        <div className="field">
          <FieldLabel
            htmlFor={priceId}
            label={currency ? t('quote.priceWithCurrency', { currency }) : t('quote.price')}
            required
          />
          <div className="relative">
            <input
              id={priceId}
              required
              type="number"
              min={1}
              inputMode="decimal"
              placeholder="0"
              className="tabular font-semibold"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
            />
          </div>
        </div>

      <div className="field">
        <FieldLabel htmlFor={proposedDateId} label={tr('Date')} optional />
        <input id={proposedDateId} type="date" min={today} value={proposedDate} onChange={(e) => setProposedDate(e.target.value)} />
      </div>
      <div className="field">
        <FieldLabel htmlFor={placeId} label={tr('Place')} optional />
        <input id={placeId} maxLength={200} value={place} onChange={(e) => setPlace(e.target.value)} placeholder={tr('Where the job will be done')} />
      </div>

      <div className="field">
        <FieldLabel htmlFor={descriptionId} label={tr('Message to the client')} optional />
        <textarea
          id={descriptionId}
          rows={3}
          placeholder={tr('Anything the client should know before accepting')}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
      </div>

      <details className="group rounded-lg border border-ink-200">
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between px-4 text-md font-semibold text-ink-950 [&::-webkit-details-marker]:hidden">
          {tr('Add more details (optional)')}
          <ChevronDown className="h-4 w-4 text-ink-400 group-open:rotate-180" aria-hidden="true" />
        </summary>
        <div className="space-y-5 border-t border-ink-200 p-4">
        <div className="field">
          <FieldLabel htmlFor={durationId} label={tr('Estimated duration')} optional />
          <input
            id={durationId}
            placeholder={tr('e.g. 2 days')}
            value={estimatedDuration}
            onChange={(e) => setEstimatedDuration(e.target.value)}
          />
        </div>
        <div className="field">
          <FieldLabel htmlFor={expiresAtId} label={tr('Offer valid until')} optional />
          <input id={expiresAtId} type="date" value={expiresAt} onChange={(e) => setExpiresAt(e.target.value)} />
        </div>

      <div className="field">
        <FieldLabel htmlFor={materialsId} label={tr('Materials')} optional />
        <input
          id={materialsId}
          placeholder={tr('e.g. Paint and brushes included')}
          value={materials}
          onChange={(e) => setMaterials(e.target.value)}
        />
      </div>

      <ListEditor
        label={tr("What's included")}
        placeholder={tr('e.g. 2 hours of coverage')}
        items={includedItems}
        setItems={setIncludedItems}
      />
      <ListEditor
        label={tr("What's NOT included")}
        placeholder={tr('e.g. Travel outside Kigali')}
        items={excludedItems}
        setItems={setExcludedItems}
      />

      <div className="field">
        <FieldLabel htmlFor={fileId} label={tr('Attachments')} optional />
        <label
          htmlFor={fileId}
          className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-ink-300 bg-ink-50/60 px-4 py-4 text-sm font-semibold text-ink-600 hover:border-brand-300 hover:bg-brand-50/50 hover:text-brand-700 focus-within:border-brand-500 focus-within:ring-2 focus-within:ring-brand-600/25"
        >
          {uploading ? (
            <span
              aria-hidden="true"
              className="h-4 w-4 animate-spin rounded-full border-2 border-ink-300 border-t-brand-600"
            />
          ) : (
            <Paperclip className="h-4 w-4" aria-hidden="true" />
          )}
          {uploading ? tr('Uploading…') : tr('Add a photo or PDF')}
          <input
            id={fileId}
            type="file"
            accept="image/jpeg,image/png,image/webp,application/pdf"
            multiple
            hidden
            onChange={(e) => handleFiles(e.target.files)}
          />
        </label>
        <p className="hint">{tr('JPEG, PNG, WebP or PDF. Up to 5 files.')}</p>

        {attachments.length > 0 && (
          <ul className="mt-2.5 space-y-1.5">
            {attachments.map((a) => (
              <li key={a.storageKey} className="chip w-full justify-between py-1 pl-3 pr-1">
                <span className="min-w-0 truncate">{a.fileName}</span>
                <button
                  type="button"
                  onClick={() => setAttachments((prev) => prev.filter((x) => x.storageKey !== a.storageKey))}
                  aria-label={`${tr('Remove')} ${a.fileName}`}
                  className="icon-btn -my-1 -mr-1"
                >
                  <X className="h-3 w-3" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
        {mayManage && rules.data && (
          <div className="field border-t border-ink-200 pt-4">
            <FieldLabel htmlFor={`${priceId}-name`} label={tr('Save this offer to use again')} optional />
            <div className="flex items-start gap-2">
              <input id={`${priceId}-name`} maxLength={80} value={saveAs} onChange={(e) => setSaveAs(e.target.value)} placeholder={tr('e.g. Standard house cleaning')} disabled={rules.full('saved_offers')} />
              <button type="button" className="btn-secondary shrink-0" disabled={!saveAs.trim() || rules.full('saved_offers')} onClick={() => void saveForLater()}>{tr('Save')}</button>
            </div>
            {rules.full('saved_offers') && <p className="hint">{tr('Your plan has no room for more saved offers.')}</p>}
            {saveNote && <p role={saveNote.ok ? 'status' : 'alert'} className={saveNote.ok ? 'hint' : 'error-text'}>{tr(saveNote.text)}</p>}
          </div>
        )}
        </div>
      </details>

      {error && (
        <div className="alert alert-error" role="alert">
          <span>{tr(error)}</span>
        </div>
      )}

      <button disabled={busy || uploading} aria-busy={busy} className="btn-primary btn-lg w-full">
        {busy ? tr('Sending…') : tr(inChat ? 'Send quote' : 'Send my price')}
      </button>
    </form>
  );
}
