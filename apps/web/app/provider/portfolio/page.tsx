'use client';

import { useI18n } from '@/components/locale-provider';
import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Film, ImagePlus, Images, Plus, Trash2, Wand2 } from 'lucide-react';
import { ApiError, offeringsApi, portfolioApi } from '@/lib/api';
import { SearchablePicker, type SearchableOption } from '@/components/ui/searchable-picker';
import { PageHeader, Panel, EmptyState, LoadingBlock } from '@/components/ui/page';

interface PortfolioImageItem {
  id: string;
  url: string;
  mediaType: 'IMAGE' | 'VIDEO';
  beforeAfterRole: 'BEFORE' | 'AFTER' | null;
  beforeAfterGroup: string | null;
}

interface PortfolioItem {
  id: string;
  title: string;
  description: string | null;
  projectDate: string | null;
  service: { id: string; name: string } | null;
  images: PortfolioImageItem[];
}

export default function ProviderPortfolioPage() {
  const { translateMessage: tr } = useI18n();
  const [projects, setProjects] = useState<PortfolioItem[]>([]);
  const [offerings, setOfferings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [form, setForm] = useState({ title: '', description: '', serviceId: '', projectDate: '' });

  const load = () => {
    setLoading(true);
    setLoadError(false);
    return portfolioApi
      .mine()
      .then(setProjects)
      .catch(() => setLoadError(true))
      .finally(() => setLoading(false));
  };

  const serviceOptions = useMemo<SearchableOption[]>(
    () => [
      { value: '', label: tr('No category') },
      ...offerings.map((offering) => ({
        value: offering.service.id,
        label: offering.title || offering.service.name,
        keywords: offering.service.name,
      })),
    ],
    [offerings, tr],
  );

  useEffect(() => {
    Promise.all([portfolioApi.mine(), offeringsApi.mine()])
      .then(([p, o]) => {
        setProjects(p);
        setOfferings(o);
      })
      .catch(() => setLoadError(true))
      .finally(() => setLoading(false));
  }, []);

  async function createProject(e: React.FormEvent) {
    e.preventDefault();
    if (!form.title.trim()) return;
    setCreating(true);
    setError(null);
    try {
      await portfolioApi.create({
        title: form.title,
        description: form.description || undefined,
        serviceId: form.serviceId || undefined,
        projectDate: form.projectDate || undefined,
      });
      setForm({ title: '', description: '', serviceId: '', projectDate: '' });
      await load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not create project');
    } finally {
      setCreating(false);
    }
  }

  async function removeProject(id: string) {
    await portfolioApi.remove(id);
    await load();
  }

  return (
    <main className="page-narrow py-6 pb-24 md:py-8">
      <PageHeader
        eyebrow={tr("Provider")}
        title={tr("Portfolio")}
        description={tr("Show off past work with photos, videos, and before/after pairs — clients trust a portfolio far more than a plain description.")}
      />

      <div className="alert alert-warning mb-8" role="note">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
        <div>
          <p className="font-semibold">{tr("Only upload your own real work")}</p>
          <p className="mt-1">
            {tr("AI-generated videos, stock footage, or anyone else's work is not allowed in your portfolio. Content that breaks this rule may be removed.")}
          </p>
        </div>
      </div>

      <Panel title={tr("Add a project")} className="mb-8">
        <form onSubmit={createProject} className="space-y-4">
          <div className="field">
            <label htmlFor="project-title" className="label">
              {tr("Project title")}
            </label>
            <input
              id="project-title"
              placeholder={tr("e.g. Kimisagara wedding shoot")}
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </div>
          <div className="field">
            <label htmlFor="project-description" className="label">
              {tr("Description")} <span className="font-normal text-ink-400">{tr("(optional)")}</span>
            </label>
            <textarea
              id="project-description"
              rows={2}
              placeholder={tr("What did the job involve?")}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="field">
              <label htmlFor="project-service" className="label">
                {tr("Service")} <span className="font-normal text-ink-400">{tr("(optional)")}</span>
              </label>
              <SearchablePicker
                id="project-service"
                options={serviceOptions}
                value={form.serviceId}
                onChange={(next) => setForm({ ...form, serviceId: next })}
                placeholder={tr('No category')}
                searchPlaceholder={tr('Search services…')}
                emptyLabel={tr('No matching service')}
              />
            </div>
            <div className="field">
              <label htmlFor="project-date" className="label">
                {tr("Project date")} <span className="font-normal text-ink-400">{tr("(optional)")}</span>
              </label>
              <input
                id="project-date"
                type="date"
                value={form.projectDate}
                onChange={(e) => setForm({ ...form, projectDate: e.target.value })}
              />
            </div>
          </div>
          {error && (
            <p className="error-text" role="alert">
              {tr(error)}
            </p>
          )}
          <button
            disabled={creating}
            className="btn-primary btn-lg w-full"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            {creating ? 'Adding…' : 'Add project'}
          </button>
        </form>
      </Panel>

      {loading && <LoadingBlock label={tr("Loading your portfolio…")} />}

      {!loading && loadError && (
        <EmptyState
          icon={Images}
          title={tr("We couldn’t load your portfolio.")}
          body={tr("Your projects are safe. Check your connection and try again.")}
          action={
            <button type="button" onClick={() => void load()} className="btn-primary btn-sm">
              {tr("Try again")}
            </button>
          }
        />
      )}

      {!loading && !loadError && projects.length === 0 && (
        <EmptyState
          icon={Images}
          title={tr("No portfolio projects yet")}
          body="Add your first project above — then attach photos and videos to it."
        />
      )}

      <div className="flex flex-col gap-4">
        {projects.map((project) => (
          <ProjectCard key={project.id} project={project} onChanged={load} onRemove={() => removeProject(project.id)} />
        ))}
      </div>
    </main>
  );
}

function ProjectCard({
  project,
  onChanged,
  onRemove,
}: {
  project: PortfolioItem;
  onChanged: () => void;
  onRemove: () => void;
}) {
  const { translateMessage: tr } = useI18n();
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pendingBeforeAfter, setPendingBeforeAfter] = useState(false);

  async function handleImageFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    setUploading(true);
    setError(null);
    try {
      const group = pendingBeforeAfter ? crypto.randomUUID() : undefined;
      for (const [i, file] of Array.from(files).entries()) {
        const uploaded = await portfolioApi.uploadImage(file);
        await portfolioApi.addImage(project.id, {
          url: uploaded.url,
          storageKey: uploaded.key,
          mediaType: 'IMAGE',
          beforeAfterRole: group ? (i === 0 ? 'BEFORE' : 'AFTER') : undefined,
          beforeAfterGroup: group,
        });
      }
      setPendingBeforeAfter(false);
      onChanged();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not upload photo');
    } finally {
      setUploading(false);
    }
  }

  async function handleVideoFile(files: FileList | null) {
    if (!files || files.length === 0) return;
    setUploading(true);
    setError(null);
    try {
      const uploaded = await portfolioApi.uploadVideo(files[0]);
      await portfolioApi.addImage(project.id, { url: uploaded.url, storageKey: uploaded.key, mediaType: 'VIDEO' });
      onChanged();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not upload video');
    } finally {
      setUploading(false);
    }
  }

  async function removeMedia(imageId: string) {
    await portfolioApi.removeImage(imageId);
    onChanged();
  }

  return (
    <div className="surface-card p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-bold text-ink-950">{project.title}</p>
          <p className="mt-0.5 text-xs text-ink-500">
            {project.service?.name}
            {project.service && project.projectDate ? ' · ' : ''}
            {project.projectDate ? new Date(project.projectDate).toLocaleDateString() : ''}
          </p>
        </div>
        <button
          onClick={onRemove}
          className="icon-btn shrink-0"
          aria-label={`${tr('Delete project')} ${project.title}`}
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>
      {project.description && <p className="prose-copy mt-2">{project.description}</p>}

      {project.images.length > 0 && (
        <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
          {project.images.map((img) => (
            <div key={img.id} className="group relative aspect-square overflow-hidden rounded-lg bg-ink-100">
              {img.mediaType === 'VIDEO' ? (
                <video src={img.url} className="h-full w-full object-cover" muted />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img loading="lazy" decoding="async" src={img.url} alt="" className="h-full w-full object-cover" />
              )}
              {img.beforeAfterRole && (
                <span className="absolute left-1 top-1 rounded bg-home-night/70 px-1.5 py-0.5 text-2xs font-bold text-white">
                  {img.beforeAfterRole}
                </span>
              )}
              {img.mediaType === 'VIDEO' && (
                <span className="absolute right-1 top-1 rounded bg-home-night/70 p-1 text-white" aria-hidden="true">
                  <Film className="h-3 w-3" />
                </span>
              )}
              <button
                onClick={() => removeMedia(img.id)}
                aria-label={`${tr(img.mediaType === 'VIDEO' ? 'Remove video from' : 'Remove photo from')} ${project.title}`}
                className="absolute inset-0 flex items-center justify-center bg-home-forest/60 text-white opacity-0 transition focus:opacity-100 group-hover:opacity-100"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      )}

      {error && (
        <p className="error-text mt-2" role="alert">
          {tr(error)}
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <label className="btn-secondary btn-sm cursor-pointer">
          <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" /> {tr("Add photos")}
          <input type="file" accept="image/*" multiple hidden onChange={(e) => handleImageFiles(e.target.files)} disabled={uploading} />
        </label>
        <label className="btn-secondary btn-sm cursor-pointer">
          <Film className="h-3.5 w-3.5" aria-hidden="true" /> {tr("Add video")}
          <input type="file" accept="video/*" hidden onChange={(e) => handleVideoFile(e.target.files)} disabled={uploading} />
        </label>
        <label className="btn-secondary btn-sm cursor-pointer text-ink-700">
          <input
            type="checkbox"
            className="h-3.5 w-3.5"
            checked={pendingBeforeAfter}
            onChange={(e) => setPendingBeforeAfter(e.target.checked)}
          />
          <Wand2 className="h-3.5 w-3.5" aria-hidden="true" /> {tr("Next 2 photos are a before/after pair")}
        </label>
        {uploading && <span className="text-xs font-medium text-ink-400">{tr("Uploading…")}</span>}
        <p className="w-full text-2xs leading-relaxed text-ink-400">
          {tr("Videos must be your own real work — AI-generated, stock, or borrowed clips are not allowed.")}
        </p>
      </div>
    </div>
  );
}