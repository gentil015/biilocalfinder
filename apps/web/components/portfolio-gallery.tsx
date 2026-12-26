'use client';

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, ExternalLink, Maximize2, MoveHorizontal, Play } from 'lucide-react';
import { useI18n } from '@/components/locale-provider';
import { Sheet } from '@/components/ui/sheet';
import { factsOf, OPTION_TEXT, splitMedia, STYLE_TEXT, type PortfolioMedia, type PortfolioProject } from '@/lib/portfolio';

type Open = (image: PortfolioMedia) => void;

const FIRST = 4;
/** These need the whole width; the others stand two in a row. */
const WIDE = ['ALBUM', 'EVENT', 'MENU'];

function Picture({ image, className = '', eager }: { image: PortfolioMedia; className?: string; eager?: boolean }) {
  if (image.mediaType === 'VIDEO') {
    return (
      <span className={`flex min-h-24 items-center justify-center bg-home-night text-white ${className}`}>
        <Play className="h-8 w-8" aria-hidden="true" />
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={image.url} alt="" loading={eager ? 'eager' : 'lazy'} decoding="async" draggable={false} className={`object-cover ${className}`} />
  );
}

function Tile({ image, label, onOpen, className = '', children }: { image: PortfolioMedia; label: string; onOpen: Open; className?: string; children?: ReactNode }) {
  return (
    <button type="button" onClick={() => onOpen(image)} aria-label={label} className={`relative block w-full overflow-hidden rounded-lg bg-ink-100 focus-visible:z-10 ${className}`}>
      <Picture image={image} className="h-full w-full" />
      {children}
    </button>
  );
}

const Tag = ({ children, className = '' }: { children: ReactNode; className?: string }) => (
  <span className={`pointer-events-none absolute rounded-md bg-home-night/85 px-2 py-0.5 text-xs font-semibold text-white ${className}`}>{children}</span>
);

/** Two photos of the same place; the line between them follows the finger. */
function Compare({ before, after, title, onOpen }: { before: PortfolioMedia; after: PortfolioMedia; title: string; onOpen: Open }) {
  const { translateMessage: tr } = useI18n();
  const [place, setPlace] = useState(50);
  return (
    <div className="relative aspect-[4/3] select-none overflow-hidden rounded-xl bg-ink-100">
      <Picture image={after} className="absolute inset-0 h-full w-full" />
      <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - place}% 0 0)` }}>
        <Picture image={before} className="h-full w-full" />
      </div>
      <input
        type="range"
        min={0}
        max={100}
        value={place}
        onChange={(event) => setPlace(Number(event.target.value))}
        aria-label={`${tr('Compare before and after')}: ${title}`}
        aria-valuetext={`${tr('Before')} ${place}%`}
        className="peer absolute inset-0 h-full w-full cursor-ew-resize touch-pan-y opacity-0"
      />
      <span
        className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-white peer-focus-visible:[&>span]:ring-4 peer-focus-visible:[&>span]:ring-sun"
        style={{ left: `${place}%` }}
      >
        <span className="absolute left-1/2 top-1/2 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white text-home-night shadow-lg">
          <MoveHorizontal className="h-5 w-5" aria-hidden="true" />
        </span>
      </span>
      <Tag className="bottom-3 left-3">{tr('Before')}</Tag>
      <Tag className="bottom-3 right-3">{tr('After')}</Tag>
      <button
        type="button"
        onClick={() => onOpen(after)}
        aria-label={`${tr('Open')}: ${title}`}
        className="absolute right-2 top-2 flex h-11 w-11 items-center justify-center rounded-lg bg-home-night/70 text-white hover:bg-home-night"
      >
        <Maximize2 className="h-4 w-4" aria-hidden="true" />
      </button>
    </div>
  );
}

/** The problem on the left, the result on the right. */
function Repair({ before, after, title, onOpen }: { before: PortfolioMedia; after: PortfolioMedia; title: string; onOpen: Open }) {
  const { translateMessage: tr } = useI18n();
  const [problem, result] = STYLE_TEXT.REPAIR.pair!;
  return (
    <div className="relative grid grid-cols-2 gap-1.5">
      <Tile image={before} label={`${tr('Open')}: ${tr(problem)}, ${title}`} onOpen={onOpen} className="aspect-[3/4]">
        <Tag className="bottom-2 left-2">{tr(problem)}</Tag>
      </Tile>
      <Tile image={after} label={`${tr('Open')}: ${tr(result)}, ${title}`} onOpen={onOpen} className="aspect-[3/4]">
        <Tag className="bottom-2 left-2 !bg-success-700">{tr(result)}</Tag>
      </Tile>
      <span className="pointer-events-none absolute left-1/2 top-1/2 z-10 flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white text-home-night shadow-lg">
        <ArrowRight className="h-5 w-5" aria-hidden="true" />
      </span>
    </div>
  );
}

function Strip({ photos, title, onOpen, max = 4 }: { photos: PortfolioMedia[]; title: string; onOpen: Open; max?: number }) {
  const { translateMessage: tr } = useI18n();
  if (photos.length === 0) return null;
  const rest = photos.length - max;
  return (
    <div className="mt-1.5 grid grid-cols-4 gap-1.5">
      {photos.slice(0, max).map((photo, index) => (
        <Tile key={photo.id} image={photo} label={`${tr('Open')}: ${photo.caption || title}`} onOpen={onOpen} className="aspect-square">
          {rest > 0 && index === max - 1 && (
            <span className="absolute inset-0 flex items-center justify-center bg-home-night/65 text-lg font-semibold text-white">+{rest}</span>
          )}
        </Tile>
      ))}
    </div>
  );
}

function Facts({ facts }: { facts: string[] }) {
  const { translateMessage: tr } = useI18n();
  if (facts.length === 0) return null;
  return (
    <ul className="mt-2 flex flex-wrap gap-1.5">
      {facts.map((fact) => (
        <li key={fact} className="badge badge-neutral">{tr(OPTION_TEXT[fact])}</li>
      ))}
    </ul>
  );
}

/** One project, drawn the way its trade is judged. */
export function PortfolioCard({ project, actions }: { project: PortfolioProject; actions?: ReactNode }) {
  const { translateMessage: tr } = useI18n();
  const [openId, setOpenId] = useState<string | null>(null);
  const style = project.style ?? 'PHOTOS';
  const { pairs, photos } = useMemo(() => splitMedia(project.images ?? []), [project.images]);
  const media = useMemo(() => [...pairs.flatMap((pair) => [pair.before, pair.after]), ...photos], [pairs, photos]);
  const facts = factsOf(project.details);
  const { title } = project;
  const open: Open = (image) => setOpenId(image.id);

  const pairViews = pairs.map(({ key, before, after }) =>
    style === 'REPAIR' ? (
      <Repair key={key} before={before} after={after} title={title} onOpen={open} />
    ) : (
      <Compare key={key} before={before} after={after} title={title} onOpen={open} />
    ),
  );
  const words = (
    <>
      <h3 className="card-title">{title}</h3>
      <Facts facts={facts} />
      {project.description && <p className="body-text mt-2 line-clamp-3">{project.description}</p>}
      {project.link && style !== 'SHOW' && (
        <a href={project.link} target="_blank" rel="noopener noreferrer nofollow" className="btn-link mt-1">
          <Play className="h-4 w-4" aria-hidden="true" /> {tr('Watch the video')}
        </a>
      )}
    </>
  );

  let body: ReactNode;
  if (style === 'EVENT' && photos.length > 0) {
    const [cover, ...rest] = photos;
    body = (
      <>
        {pairs.length > 0 && <div className="mb-1.5 space-y-1.5">{pairViews}</div>}
        <Tile image={cover} label={`${tr('Open')}: ${title}`} onOpen={open} className="aspect-[4/3] !rounded-xl sm:aspect-[16/9]">
          <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-home-night via-home-night/70 to-transparent px-4 pb-4 pt-16 text-left text-white sm:px-5 sm:pb-5">
            <span className="block font-display text-xl font-bold sm:text-2xl">{title}</span>
            {facts.length > 0 && <span className="mt-1 block text-sm text-white/90">{facts.map((fact) => tr(OPTION_TEXT[fact])).join(' · ')}</span>}
          </span>
        </Tile>
        <Strip photos={rest} title={title} onOpen={open} />
        {project.description && <p className="body-text mt-3 line-clamp-3">{project.description}</p>}
        {project.link && (
          <a href={project.link} target="_blank" rel="noopener noreferrer nofollow" className="btn-link mt-1">
            <Play className="h-4 w-4" aria-hidden="true" /> {tr('Watch the video')}
          </a>
        )}
      </>
    );
  } else if (style === 'MENU') {
    body = (
      <>
        <div className="mb-3">{words}</div>
        {pairViews}
        <ul className="grid grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-3">
          {photos.map((photo) => (
            <li key={photo.id}>
              <Tile image={photo} label={`${tr('Open')}: ${photo.caption || title}`} onOpen={open} className="aspect-square !rounded-xl" />
              {photo.caption && <p className="body-strong mt-1.5">{photo.caption}</p>}
            </li>
          ))}
        </ul>
      </>
    );
  } else if (style === 'ALBUM') {
    body = (
      <>
        <div className="mb-3">{words}</div>
        {pairViews}
        <div className={`gap-1.5 [&>*]:mb-1.5 [&>*]:break-inside-avoid ${photos.length > 1 ? 'columns-2' : ''} ${photos.length > 2 ? 'sm:columns-3' : ''}`}>
          {photos.map((photo) => (
            <Tile key={photo.id} image={photo} label={`${tr('Open')}: ${photo.caption || title}`} onOpen={open} />
          ))}
        </div>
      </>
    );
  } else if (style === 'SHOW') {
    const cover = photos.find((photo) => photo.mediaType !== 'VIDEO');
    const rest = photos.filter((photo) => photo !== cover);
    body = (
      <>
        <div className="relative isolate flex aspect-[4/3] flex-col justify-end overflow-hidden rounded-xl bg-home-night p-4 text-white sm:p-5">
          {cover && (
            <button type="button" onClick={() => open(cover)} aria-label={`${tr('Open')}: ${title}`} className="absolute inset-0 -z-10">
              <Picture image={cover} className="h-full w-full" />
              <span className="absolute inset-0 bg-gradient-to-t from-home-night via-home-night/50 to-home-night/10" />
            </button>
          )}
          <span className="pointer-events-none flex h-8 items-end gap-1" aria-hidden="true">
            {[45, 80, 100, 60, 90, 40, 70].map((height, index) => (
              <span key={index} className="w-1 rounded-full bg-sun" style={{ height: `${height}%` }} />
            ))}
          </span>
          <h3 className="pointer-events-none mt-3 font-display text-xl font-bold !text-white">{title}</h3>
          {facts.length > 0 && <p className="pointer-events-none mt-1 text-sm text-white/90">{facts.map((fact) => tr(OPTION_TEXT[fact])).join(' · ')}</p>}
          {project.link && (
            <a href={project.link} target="_blank" rel="noopener noreferrer nofollow" className="btn mt-4 self-start bg-white text-home-night hover:bg-white/90">
              <Play className="h-4 w-4 fill-current" aria-hidden="true" /> {tr('Watch or listen')}
              <ExternalLink className="h-3.5 w-3.5 opacity-60" aria-hidden="true" />
            </a>
          )}
        </div>
        <Strip photos={rest} title={title} onOpen={open} />
        {pairs.length > 0 && <div className="mt-1.5 space-y-1.5">{pairViews}</div>}
        {project.description && <p className="body-text mt-3 line-clamp-3">{project.description}</p>}
      </>
    );
  } else {
    const [cover, ...rest] = photos;
    body = (
      <>
        {pairs.length > 0 ? (
          <div className="space-y-1.5">{pairViews}</div>
        ) : (
          cover && <Tile image={cover} label={`${tr('Open')}: ${title}`} onOpen={open} className="aspect-[4/3] !rounded-xl" />
        )}
        <Strip photos={pairs.length > 0 ? photos : rest} title={title} onOpen={open} />
        <div className="mt-3">{words}</div>
      </>
    );
  }

  return (
    <article>
      {body}
      {actions}
      {openId && <Viewer media={media} openId={openId} title={title} repair={style === 'REPAIR'} onMove={setOpenId} />}
    </article>
  );
}

function Viewer({ media, openId, title, repair, onMove }: { media: PortfolioMedia[]; openId: string; title: string; repair: boolean; onMove: (id: string | null) => void }) {
  const { translateMessage: tr } = useI18n();
  const index = Math.max(0, media.findIndex((image) => image.id === openId));
  const image = media[index];
  const count = media.length;
  const go = (step: number) => onMove(media[(index + step + count) % count].id);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
      if (step) onMove(media[(index + step + count) % count].id);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [index, count, media, onMove]);

  const names = STYLE_TEXT[repair ? 'REPAIR' : 'BEFORE_AFTER'].pair!;
  const role = image.beforeAfterRole ? tr(names[image.beforeAfterRole === 'BEFORE' ? 0 : 1]) : null;
  return (
    <Sheet
      size="lg"
      title={[image.caption || title, role].filter(Boolean).join(' · ')}
      onClose={() => onMove(null)}
      footer={
        count > 1 ? (
          <div className="flex items-center justify-between">
            <button type="button" onClick={() => go(-1)} className="btn-secondary" aria-label={tr('Previous photo')}>
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
            </button>
            <span className="tabular text-sm text-ink-600" role="status">{index + 1} / {count}</span>
            <button type="button" onClick={() => go(1)} className="btn-secondary" aria-label={tr('Next photo')}>
              <ChevronRight className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        ) : undefined
      }
    >
      {image.mediaType === 'VIDEO' ? (
        <video key={image.id} src={image.url} controls playsInline preload="metadata" aria-label={title} className="max-h-[65dvh] w-full bg-home-night" />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element
        <img key={image.id} src={image.url} alt={image.caption || title} className="mx-auto max-h-[65dvh] w-auto max-w-full object-contain" />
      )}
    </Sheet>
  );
}

/** Narrow cards stand two in a row; one that stands alone is a little wider. */
export function PortfolioGrid({ projects, actions }: { projects: PortfolioProject[]; actions?: (project: PortfolioProject) => ReactNode }) {
  const isWide = (project: PortfolioProject) => WIDE.includes(project.style ?? 'PHOTOS');
  const ordered = [...projects.filter((project) => !isWide(project)), ...projects.filter(isWide)];
  const narrow = projects.length - projects.filter(isWide).length;
  return (
    <ul className="grid gap-x-5 gap-y-9 sm:grid-cols-2">
      {ordered.map((project) => (
        <li key={project.id} className={`min-w-0 ${isWide(project) || narrow === 1 ? 'sm:col-span-2' : ''} ${narrow === 1 && !isWide(project) ? 'max-w-xl' : ''}`}>
          <PortfolioCard project={project} actions={actions?.(project)} />
        </li>
      ))}
    </ul>
  );
}

/** Everything a provider shows, one service at a time if there are several. */
export function PortfolioGallery({ projects }: { projects: PortfolioProject[] }) {
  const { translateMessage: tr } = useI18n();
  const [service, setService] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  const services = useMemo(
    () => [...new Map(projects.filter((p) => p.service).map((p) => [p.service!.id, p.service!.name])).entries()],
    [projects],
  );
  const chosen = service ? projects.filter((p) => p.service?.id === service) : projects;
  const shown = all ? chosen : chosen.slice(0, FIRST);

  return (
    <div>
      {services.length > 1 && (
        <div className="scroll-x mb-4 flex gap-2" role="group" aria-label={tr('Show photos of')}>
          {[[null, tr('All')] as const, ...services].map(([id, name]) => (
            <button key={id ?? 'all'} type="button" onClick={() => setService(id)} aria-pressed={service === id} className={`shrink-0 ${service === id ? 'chip-active' : 'chip-interactive'}`}>
              {name}
            </button>
          ))}
        </div>
      )}
      <PortfolioGrid projects={shown} />
      {shown.length < chosen.length && (
        <button type="button" onClick={() => setAll(true)} className="btn-secondary mt-6">
          {tr('Show all jobs')} ({chosen.length})
        </button>
      )}
    </div>
  );
}
