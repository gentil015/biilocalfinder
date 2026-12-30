'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from '@/components/link';
import { Camera, Images, Music, PartyPopper, Pencil, Plus, SplitSquareHorizontal, Trash2, UtensilsCrossed, Wrench, type LucideIcon } from 'lucide-react';
import { useI18n } from '@/components/locale-provider';
import { PortfolioGrid } from '@/components/portfolio-gallery';
import { PortfolioEditor } from '@/components/portfolio-editor';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { ErrorState, LoadingBlock, PageHeader } from '@/components/ui/page';
import { ApiError, getActiveWorkspaceId, portfolioApi, subscriptionsApi } from '@/lib/api';
import { hasWork, STYLE_TEXT, type PortfolioProject, type PortfolioStyle, type PortfolioStyles } from '@/lib/portfolio';

const ICONS: Record<PortfolioStyle, LucideIcon> = {
  BEFORE_AFTER: SplitSquareHorizontal,
  REPAIR: Wrench,
  ALBUM: Camera,
  EVENT: PartyPopper,
  MENU: UtensilsCrossed,
  SHOW: Music,
  PHOTOS: Images,
};

interface Data {
  projects: PortfolioProject[];
  styles: PortfolioStyles;
  room: { images: number | null; videos: number | null };
}

export default function ProviderPortfolioPage() {
  const { translateMessage: tr } = useI18n();
  const { confirm, dialog } = useConfirm();
  const [data, setData] = useState<Data | null>(null);
  const [failed, setFailed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ project: PortfolioProject | null; serviceId: string } | null>(null);

  const load = async () => {
    setFailed(false);
    try {
      const [projects, styles, usage] = await Promise.all([portfolioApi.mine(), portfolioApi.styles(), subscriptionsApi.usage()]);
      setData({ projects, styles, room: { images: usage.remainingPortfolioImageSlots, videos: usage.remainingPortfolioVideoSlots } });
    } catch {
      setFailed(true);
    }
  };
  useEffect(() => {
    void load();
  }, []);

  /** One idea for each trade that has nothing to show yet. */
  const ideas = useMemo(() => {
    if (!data) return [];
    const shown = new Set(data.projects.filter(hasWork).map((project) => project.service?.id));
    const done = new Set(data.styles.services.filter((service) => shown.has(service.serviceId)).map((service) => service.category));
    return [...new Map(data.styles.services.filter((service) => !done.has(service.category)).map((service) => [service.category, service])).values()];
  }, [data]);

  if (!data) {
    return (
      <main className="page-narrow py-6 pb-24 md:py-8">
        {failed ? <ErrorState title="We could not load your photos." onRetry={() => void load()} /> : <LoadingBlock />}
      </main>
    );
  }

  const { projects, styles, room } = data;
  const add = (serviceId = styles.services.length === 1 ? styles.services[0].serviceId : '') => setEditing({ project: null, serviceId });

  const remove = async (project: PortfolioProject) => {
    const yes = await confirm({
      title: `${tr('Delete')} “${project.title}”?`,
      body: tr('Clients will no longer see these photos.'),
      confirmLabel: tr('Delete'),
      cancelLabel: tr('Cancel'),
      destructive: true,
    });
    if (!yes) return;
    setError(null);
    try {
      await portfolioApi.remove(project.id);
      await load();
    } catch (problem) {
      setError(problem instanceof ApiError ? problem.message : 'We could not delete this. Try again.');
    }
  };

  return (
    <main className="page-narrow py-6 pb-24 md:py-8">
      <PageHeader
        title="Photos of my work"
        description={projects.length ? 'This is how clients see your work.' : 'Clients choose providers whose work they can see.'}
        actions={
          (projects.length > 0 || ideas.length === 0) && (
            <button type="button" onClick={() => add()} className="btn-primary">
              <Plus className="h-4 w-4" aria-hidden="true" /> {tr('Show a job you did')}
            </button>
          )
        }
      />

      {error && <p role="alert" className="alert alert-error mb-5">{tr(error)}</p>}

      {ideas.length > 0 && (
        <section aria-labelledby="ideas" className="mb-10">
          <h2 id="ideas" className="section-title mb-3">{tr(projects.length ? 'Not shown yet' : 'Start with one job')}</h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {ideas.map((idea) => {
              const Icon = ICONS[idea.style];
              return (
                <li key={idea.category}>
                  <button type="button" onClick={() => add(idea.serviceId)} className="surface-card-interactive flex h-full w-full items-center gap-4 p-4 text-left">
                    <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                      <Icon className="h-6 w-6" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="card-title block">{tr(idea.category)}</span>
                      <span className="mt-0.5 block text-sm text-ink-600">{tr(STYLE_TEXT[idea.style].hint)}</span>
                    </span>
                    <Plus className="h-5 w-5 shrink-0 text-brand-700" aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {projects.length > 0 && (
        <PortfolioGrid
          projects={projects}
          actions={(project) => (
            <div className="mt-3 flex items-center gap-2">
              <button type="button" onClick={() => setEditing({ project, serviceId: '' })} aria-label={`${tr('Edit')}: ${project.title}`} className="btn-secondary">
                <Pencil className="h-4 w-4" aria-hidden="true" /> {tr(hasWork(project) ? 'Edit' : 'Add photos')}
              </button>
              <button type="button" onClick={() => void remove(project)} aria-label={`${tr('Delete')}: ${project.title}`} className="icon-btn">
                <Trash2 className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
          )}
        />
      )}

      {room.images !== null && (
        <p className="meta-text mt-10 border-t border-ink-200 pt-4">
          {tr('Photos you can still add')}: <strong className="tabular text-ink-900">{room.images}</strong>
          {' · '}
          <Link href={`/dashboard/${getActiveWorkspaceId()}/billing`} className="text-link">{tr('See plans')}</Link>
        </p>
      )}

      {editing && (
        <PortfolioEditor
          project={editing.project}
          serviceId={editing.serviceId}
          styles={styles}
          room={room}
          onClose={(changed) => {
            setEditing(null);
            if (changed) void load();
          }}
        />
      )}
      {dialog}
    </main>
  );
}
