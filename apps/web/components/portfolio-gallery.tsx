'use client';

import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Play } from 'lucide-react';
import { useI18n } from '@/components/locale-provider';
import { Sheet } from '@/components/ui/sheet';

interface PortfolioImage {
  id: string;
  url: string;
  mediaType?: 'IMAGE' | 'VIDEO';
  beforeAfterRole?: 'BEFORE' | 'AFTER' | null;
  beforeAfterGroup?: string | null;
}

interface PortfolioProject {
  id: string;
  title: string;
  service?: { id: string; name: string } | null;
  images: PortfolioImage[];
}

type Item = PortfolioImage & { title: string };

const FIRST = 5;

/** Before and after belong side by side, wherever they were uploaded. */
function inOrder(project: PortfolioProject): Item[] {
  const rank = (image: PortfolioImage) => (image.beforeAfterRole === 'BEFORE' ? 0 : 1);
  const images = [...(project.images ?? [])];
  const grouped = images
    .filter((image) => image.beforeAfterGroup && image.beforeAfterRole)
    .sort((a, b) => a.beforeAfterGroup!.localeCompare(b.beforeAfterGroup!) || rank(a) - rank(b));
  const singles = images.filter((image) => !(image.beforeAfterGroup && image.beforeAfterRole));
  return [...grouped, ...singles].map((image) => ({ ...image, title: project.title }));
}

/** The provider's work: one large picture, the rest beside it, all of them openable. */
export function PortfolioGallery({ projects }: { projects: PortfolioProject[] }) {
  const { translateMessage: tr } = useI18n();
  const [service, setService] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  const [open, setOpen] = useState<number | null>(null);

  const services = useMemo(
    () => [...new Map(projects.filter((p) => p.service).map((p) => [p.service!.id, p.service!.name])).entries()],
    [projects],
  );
  const items = useMemo(
    () => (service ? projects.filter((p) => p.service?.id === service) : projects).flatMap(inOrder),
    [projects, service],
  );
  const shown = all ? items : items.slice(0, FIRST);
  const current = open === null ? null : items[open];

  useEffect(() => {
    if (open === null) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowRight') setOpen((i) => (i === null ? i : (i + 1) % items.length));
      if (event.key === 'ArrowLeft') setOpen((i) => (i === null ? i : (i - 1 + items.length) % items.length));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, items.length]);

  const role = (item: Item) => (item.beforeAfterRole ? tr(item.beforeAfterRole === 'BEFORE' ? 'Before' : 'After') : null);

  return (
    <div>
      {services.length > 1 && (
        <div className="scroll-x mb-3 flex gap-2" role="group" aria-label={tr('Show photos of')}>
          {[[null, tr('All')] as const, ...services].map(([id, name]) => (
            <button key={id ?? 'all'} type="button" onClick={() => setService(id)} aria-pressed={service === id} className={`chip-interactive shrink-0 ${service === id ? 'chip-active' : ''}`}>
              {name}
            </button>
          ))}
        </div>
      )}

      <ul className="grid grid-cols-2 gap-1.5 overflow-hidden rounded-2xl sm:grid-cols-4">
        {shown.map((item, index) => (
          <li key={item.id} className={index === 0 ? 'col-span-2 row-span-2' : ''}>
            <button
              type="button"
              onClick={() => setOpen(index)}
              aria-label={[tr('Open'), item.title, role(item)].filter(Boolean).join(': ')}
              className={`relative block w-full overflow-hidden bg-ink-100 focus-visible:z-10 ${index === 0 ? 'aspect-[4/3] sm:aspect-auto sm:h-full' : 'aspect-square'}`}
            >
              {item.mediaType === 'VIDEO' ? (
                <span className="flex h-full min-h-32 w-full items-center justify-center bg-home-night text-white">
                  <Play className="h-8 w-8" aria-hidden="true" />
                </span>
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={item.url}
                  alt=""
                  loading={index === 0 ? 'eager' : 'lazy'}
                  fetchPriority={index === 0 ? 'high' : undefined}
                  decoding="async"
                  className="h-full w-full object-cover"
                />
              )}
              {role(item) && (
                <span className="absolute bottom-2 left-2 rounded-md bg-home-night px-2 py-0.5 text-xs font-semibold text-white">{role(item)}</span>
              )}
            </button>
          </li>
        ))}
      </ul>

      {!all && items.length > FIRST && (
        <button type="button" onClick={() => setAll(true)} className="btn-secondary mt-3">
          {tr('Show all photos')} ({items.length})
        </button>
      )}

      {current && (
        <Sheet
          size="lg"
          title={[current.title, role(current)].filter(Boolean).join(' · ')}
          onClose={() => setOpen(null)}
          footer={
            items.length > 1 ? (
              <div className="flex items-center justify-between">
                <button type="button" onClick={() => setOpen((open! - 1 + items.length) % items.length)} className="btn-secondary" aria-label={tr('Previous photo')}>
                  <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                </button>
                <span className="tabular text-sm text-ink-600" role="status">{open! + 1} / {items.length}</span>
                <button type="button" onClick={() => setOpen((open! + 1) % items.length)} className="btn-secondary" aria-label={tr('Next photo')}>
                  <ChevronRight className="h-5 w-5" aria-hidden="true" />
                </button>
              </div>
            ) : undefined
          }
        >
          {current.mediaType === 'VIDEO' ? (
            <video key={current.id} src={current.url} controls playsInline preload="metadata" aria-label={current.title} className="max-h-[65dvh] w-full bg-home-night" />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img key={current.id} src={current.url} alt={current.title} className="mx-auto max-h-[65dvh] w-auto max-w-full object-contain" />
          )}
        </Sheet>
      )}
    </div>
  );
}
