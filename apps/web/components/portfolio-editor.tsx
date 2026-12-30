'use client';

import { Photo } from '@/components/photo';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronDown, ImagePlus, Play, Plus, X } from 'lucide-react';
import Link from '@/components/link';
import { useI18n } from '@/components/locale-provider';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Sheet } from '@/components/ui/sheet';
import { ApiError, getActiveWorkspaceId, portfolioApi } from '@/lib/api';
import {
  draftPhotos,
  draftProblem,
  FIELD_TEXT,
  newKey,
  OPTION_TEXT,
  saveDraft,
  STYLE_TEXT,
  toDraft,
  type Draft,
  type DraftPhoto,
  type PortfolioProject,
  type PortfolioStyles,
} from '@/lib/portfolio';

type Photo = DraftPhoto<File>;

const IMAGES = 'image/jpeg,image/png,image/webp';
const VIDEOS = 'video/mp4,video/webm,video/quicktime';

const toPhoto = (file: File): Photo => ({
  key: newKey(),
  url: URL.createObjectURL(file),
  kind: file.type.startsWith('video/') ? 'VIDEO' : 'IMAGE',
  caption: '',
  file,
});

/** A place for a photo: tap it to choose, tap the cross to empty it. */
function Slot({ photo, label, accept, multiple, onFiles, onRemove, className = 'aspect-square' }: {
  photo?: Photo;
  label: string;
  accept: string;
  multiple?: boolean;
  onFiles: (files: File[]) => void;
  onRemove?: () => void;
  className?: string;
}) {
  const { translateMessage: tr } = useI18n();
  return (
    <div className={`relative overflow-hidden rounded-xl ${photo ? 'bg-ink-100' : ''} ${className}`}>
      {photo ? (
        <>
          {photo.kind === 'VIDEO' ? (
            <span className="flex h-full w-full items-center justify-center bg-home-night text-white"><Play className="h-7 w-7" aria-hidden="true" /></span>
          ) : (
            <Photo src={photo.url} width={480} alt={label} className="h-full w-full object-cover" />
          )}
          <span className="pointer-events-none absolute bottom-2 left-2 max-w-[calc(100%-1rem)] truncate rounded-md bg-home-night/85 px-2 py-0.5 text-xs font-semibold text-white empty:hidden">
            {multiple ? '' : label}
          </span>
          <button type="button" onClick={onRemove} aria-label={`${tr('Remove photo')}: ${label}`} className="absolute right-1 top-1 flex h-11 w-11 items-center justify-center">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-home-night/85 text-white"><X className="h-4 w-4" aria-hidden="true" /></span>
          </button>
        </>
      ) : (
        <label className="flex h-full w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-ink-300 bg-ink-50 p-2 text-center text-sm font-semibold text-ink-900 transition-colors hover:border-brand-700 hover:bg-brand-50 focus-within:border-brand-700 focus-within:ring-2 focus-within:ring-brand-700">
          <ImagePlus className="h-6 w-6 text-brand-700" aria-hidden="true" />
          {label}
          <input
            type="file"
            accept={accept}
            multiple={multiple}
            className="sr-only"
            onChange={(event) => {
              const files = [...(event.target.files ?? [])];
              event.target.value = '';
              if (files.length) onFiles(files);
            }}
          />
        </label>
      )}
    </div>
  );
}

const Step = ({ title, children }: { title: string; children: ReactNode }) => (
  <fieldset className="min-w-0">
    <legend className="label mb-2">{title}</legend>
    {children}
  </fieldset>
);

/**
 * One short form for adding and changing a job. It asks for what the trade
 * needs: photos first, then a few taps. Nothing but a photo is required.
 */
export function PortfolioEditor({ project, serviceId, styles, room, onClose }: {
  project: PortfolioProject | null;
  serviceId: string;
  styles: PortfolioStyles;
  room: { images: number | null; videos: number | null };
  onClose: (changed: boolean) => void;
}) {
  const { translateMessage: tr } = useI18n();
  const [leaving, setLeaving] = useState(false);
  const [draft, setDraft] = useState<Draft<File>>(() => toDraft(project, serviceId));
  const [touched, setTouched] = useState(false);
  const [more, setMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState<string | null>(null);
  const previews = useRef<string[]>([]);
  useEffect(() => () => previews.current.forEach((url) => URL.revokeObjectURL(url)), []);

  const service = styles.services.find((item) => item.serviceId === draft.serviceId);
  const guide = service ?? styles.other;
  const text = STYLE_TEXT[guide.style];
  const asked = Boolean(draft.serviceId) || styles.services.length === 0;

  const change = (next: Partial<Draft<File>>) => {
    setTouched(true);
    setError(null);
    setDraft((now) => ({ ...now, ...next }));
  };

  // Photos taken out of a saved job give their place back once it is saved.
  const left = (kind: 'IMAGE' | 'VIDEO') => {
    const total = kind === 'IMAGE' ? room.images : room.videos;
    if (total === null) return Infinity;
    const freed = (project?.images ?? []).filter((image) => draft.removed.includes(image.id) && (image.mediaType ?? 'IMAGE') === kind).length;
    return total + freed - draftPhotos(draft).filter((photo) => !photo.id && photo.kind === kind).length;
  };
  const accept = left('VIDEO') > 0 ? `${IMAGES},${VIDEOS}` : IMAGES;

  /** Takes the files there is room for and says so when some do not fit. */
  const take = (files: File[]) => {
    const room = { IMAGE: left('IMAGE'), VIDEO: left('VIDEO') };
    const kept = files.map(toPhoto).filter((photo) => {
      previews.current.push(photo.url);
      return room[photo.kind]-- > 0;
    });
    return { kept, full: kept.length < files.length };
  };
  const fullText = 'Your plan has no room for more photos. Take one out, or choose a bigger plan.';

  const addPhotos = (files: File[]) => {
    const { kept, full } = take(files);
    change({ photos: [...draft.photos, ...kept] });
    if (full) setError(fullText);
  };
  const dropped = (photo?: Photo) => (photo?.id ? [...draft.removed, photo.id] : draft.removed);

  const pairs = text.pair && draft.pairs.length === 0 ? [{ key: 'first' }] : draft.pairs;
  const setHalf = (key: string, half: 'before' | 'after', files: File[] | null) => {
    const old = draft.pairs.find((pair) => pair.key === key);
    const { kept, full } = files ? take(files.slice(0, 1)) : { kept: [], full: false };
    const next = { ...(old ?? { key: newKey() }), [half]: kept[0] };
    const list = old ? draft.pairs.map((pair) => (pair === old ? next : pair)) : [...draft.pairs, next];
    change({ pairs: list.filter((pair) => pair.before || pair.after), removed: dropped(old?.[half]) });
    if (full) setError(fullText);
  };

  const toggle = (key: string, option: string, max: number) => {
    const now = draft.details[key] ?? [];
    const next = now.includes(option) ? now.filter((item) => item !== option) : max === 1 ? [option] : [...now, option].slice(-max);
    change({ details: { ...draft.details, [key]: next } });
  };

  // A job that was partly sent is already on the list.
  const leave = () => onClose(Boolean(draft.id) && touched);
  const close = () => {
    if (saving) return;
    if (touched) setLeaving(true);
    else leave();
  };

  const save = async () => {
    const problem = draftProblem(draft, guide);
    if (problem) {
      setError(problem === 'empty' ? 'Add at least one photo.' : 'Both photos are needed. If you have only one, add it below instead.');
      return;
    }
    setError(null);
    setSaving(tr('Saving'));
    try {
      await saveDraft(
        draft,
        guide,
        service?.name ?? tr('My work'),
        {
          upload: (file, kind) => (kind === 'VIDEO' ? portfolioApi.uploadVideo(file) : portfolioApi.uploadImage(file)),
          create: portfolioApi.create,
          update: portfolioApi.update,
          addImage: portfolioApi.addImage,
          nameImage: portfolioApi.nameImage,
          removeImage: portfolioApi.removeImage,
        },
        (done, total) => setSaving(`${tr('Sending photo')} ${done}/${total}`),
      );
      onClose(true);
    } catch (problem) {
      setDraft({ ...draft });
      setSaving(null);
      setError(problem instanceof ApiError && problem.status ? problem.message : 'The connection stopped. Press the button to continue.');
    }
  };

  // One dialog at a time: the job waits here while the question is open.
  if (leaving) {
    return (
      <ConfirmDialog
        open
        title={tr('Leave without saving?')}
        body={tr('Your new photos and answers will be lost.')}
        confirmLabel={tr('Leave')}
        cancelLabel={tr('Stay here')}
        onConfirm={leave}
        onCancel={() => setLeaving(false)}
      />
    );
  }

  return (
      <Sheet
        size="lg"
        title={tr(project ? 'Edit this job' : 'Show a job you did')}
        onClose={close}
        footer={
          asked && (
            <div>
              {error && (
                <p role="alert" className="alert alert-error mb-3">
                  {tr(error)}
                  {error === fullText && <> <Link href={`/dashboard/${getActiveWorkspaceId()}/billing`} className="font-semibold underline">{tr('See plans')}</Link></>}
                </p>
              )}
              <button type="button" onClick={() => void save()} disabled={Boolean(saving)} className="btn-primary btn-lg w-full">
                {saving ?? tr(project ? 'Save changes' : 'Show it to clients')}
              </button>
            </div>
          )
        }
      >
        <div className={`space-y-7 ${saving ? 'pointer-events-none opacity-60' : ''}`} aria-busy={Boolean(saving)}>
          {styles.services.length > 0 && (styles.services.length > 1 || (project && !service)) && (
            <Step title={tr('Which service?')}>
              <div className="flex flex-wrap gap-2">
                {styles.services.map((item) => (
                  <button key={item.serviceId} type="button" aria-pressed={draft.serviceId === item.serviceId} onClick={() => change({ serviceId: item.serviceId })} className={draft.serviceId === item.serviceId ? 'chip-active' : 'chip-interactive'}>
                    {item.name}
                  </button>
                ))}
              </div>
            </Step>
          )}

          {asked && (
            <>
              <p className="surface-panel px-4 py-3 text-md text-ink-800">{tr(text.hint)}</p>

              {guide.link && guide.style === 'SHOW' && <LinkField value={draft.link} onChange={(link) => change({ link })} />}

              {pairs.map((pair, index) => {
                const [before, after] = text.pair ?? ['Before', 'After'];
                return (
                  <div key={index} className="grid grid-cols-2 gap-2">
                    <Slot photo={pair.before} label={tr(before)} accept={IMAGES} onFiles={(files) => setHalf(pair.key, 'before', files)} onRemove={() => setHalf(pair.key, 'before', null)} className="aspect-[4/3]" />
                    <Slot photo={pair.after} label={tr(after)} accept={IMAGES} onFiles={(files) => setHalf(pair.key, 'after', files)} onRemove={() => setHalf(pair.key, 'after', null)} className="aspect-[4/3]" />
                  </div>
                );
              })}
              {text.pair && pairs.every((pair) => pair.before && pair.after) && (
                <button type="button" onClick={() => change({ pairs: [...draft.pairs, { key: newKey() }] })} className="btn-link !mt-3">
                  <Plus className="h-4 w-4" aria-hidden="true" /> {tr('Add another pair')}
                </button>
              )}

              <Step title={tr(text.photos)}>
                <ul className={`grid gap-2 ${guide.style === 'MENU' ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-3 sm:grid-cols-4'}`}>
                  {draft.photos.map((photo, index) => (
                    <li key={photo.key} className={guide.style === 'EVENT' && index === 0 ? 'col-span-2 row-span-2' : ''}>
                      <Slot
                        photo={photo}
                        multiple
                        label={`${tr(photo.kind === 'VIDEO' ? 'Video' : 'Photo')} ${index + 1}`}
                        accept={IMAGES}
                        onFiles={() => undefined}
                        onRemove={() => change({ photos: draft.photos.filter((item) => item !== photo), removed: dropped(photo) })}
                      />
                      {guide.style === 'MENU' && (
                        <input
                          value={photo.caption}
                          maxLength={80}
                          onChange={(event) => change({ photos: draft.photos.map((item) => (item === photo ? { ...item, caption: event.target.value } : item)) })}
                          aria-label={`${tr('Name of the dish')} ${index + 1}`}
                          placeholder={tr('Name of the dish')}
                          className="field mt-1.5"
                        />
                      )}
                    </li>
                  ))}
                  <li>
                    <Slot label={tr(accept === IMAGES ? 'Add photos' : 'Add photos or video')} accept={accept} multiple onFiles={addPhotos} />
                  </li>
                </ul>
              </Step>

              {guide.fields.map(({ key, options, max }) => (
                <Step key={key} title={tr(FIELD_TEXT[key])}>
                  <div className="flex flex-wrap gap-2">
                    {options.map((option) => {
                      const on = Boolean(draft.details[key]?.includes(option));
                      return (
                        <button key={option} type="button" aria-pressed={on} onClick={() => toggle(key, option, max)} className={on ? 'chip-active' : 'chip-interactive'}>
                          {tr(OPTION_TEXT[option])}
                        </button>
                      );
                    })}
                  </div>
                </Step>
              ))}

              <div className="border-t border-ink-200 pt-1">
                <button type="button" onClick={() => setMore(!more)} aria-expanded={more} className="flex min-h-11 w-full items-center justify-between text-md font-semibold text-ink-900">
                  {tr('Add a name or a few words')}
                  <ChevronDown className={`h-5 w-5 text-ink-500 transition-transform ${more ? 'rotate-180' : ''}`} aria-hidden="true" />
                </button>
                {more && (
                  <div className="space-y-4 pt-2">
                    <label className="block">
                      <span className="label">{tr('Name of this job')}</span>
                      <input value={draft.title} maxLength={120} onChange={(event) => change({ title: event.target.value })} placeholder={service?.name ?? tr('My work')} className="field" />
                    </label>
                    <label className="block">
                      <span className="label">{tr('What did you do?')}</span>
                      <textarea value={draft.description} rows={3} onChange={(event) => change({ description: event.target.value })} className="field" />
                    </label>
                    <label className="block">
                      <span className="label">{tr('When was it?')}</span>
                      <input type="date" value={draft.date} max={new Date().toISOString().slice(0, 10)} onChange={(event) => change({ date: event.target.value })} className="field" />
                    </label>
                    {guide.link && guide.style !== 'SHOW' && <LinkField value={draft.link} onChange={(link) => change({ link })} />}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </Sheet>
  );
}

function LinkField({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const { translateMessage: tr } = useI18n();
  return (
    <label className="block">
      <span className="label">{tr('Link to a mix or a video')}</span>
      <input type="url" inputMode="url" value={value} maxLength={500} onChange={(event) => onChange(event.target.value)} placeholder="https://youtu.be/…" className="field" />
      <span className="hint">{tr('YouTube, SoundCloud, Mixcloud, Audiomack, Spotify, Instagram, TikTok or Facebook.')}</span>
    </label>
  );
}
