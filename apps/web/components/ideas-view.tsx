'use client';

import Link from '@/components/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Images } from 'lucide-react';
import { IdeaWall, type IdeaList } from '@/components/idea-photos';
import { useI18n } from '@/components/locale-provider';
import { EmptyState, ErrorState, PageHeader } from '@/components/ui/page';
import { ideasApi } from '@/lib/api';

/** All photos of finished work, or those of one trade. */
export function IdeasView({ first }: { first: IdeaList | null }) {
  const { translateMessage: tr } = useI18n();
  const [list, setList] = useState(first);
  const [category, setCategory] = useState('');
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const latest = useRef(0);

  const load = useCallback(async (slug: string, wanted: number) => {
    const call = ++latest.current;
    setBusy(true);
    setFailed(false);
    try {
      const next = await ideasApi.list(slug, wanted);
      // A slower answer for another choice must not replace this one.
      if (call !== latest.current) return;
      setList((now) => {
        const before = wanted > 1 ? now?.items ?? [] : [];
        const known = new Set(before.map((idea) => idea.id));
        return { ...next, items: [...before, ...next.items.filter((idea) => !known.has(idea.id))] };
      });
      setPage(wanted);
    } catch {
      if (call === latest.current) setFailed(true);
    } finally {
      if (call === latest.current) setBusy(false);
    }
  }, []);
  // Only when the server could not get them.
  useEffect(() => {
    if (!first) void load('', 1);
  }, [first, load]);

  const choose = (slug: string) => {
    setCategory(slug);
    void load(slug, 1);
  };

  return (
    <main className="page-shell py-6 md:py-10">
      <PageHeader title={tr('Ideas from real work')} description={tr('Photos of finished jobs. Choose one to ask for the same.')} />
      {list && list.categories.length > 1 && (
        <div className="scroll-x -mx-4 mb-6 flex gap-2 px-4 sm:mx-0 sm:flex-wrap sm:px-0">
          {[{ slug: '', name: 'All' }, ...list.categories].map(({ slug, name }) => (
            <button
              key={slug}
              type="button"
              aria-pressed={category === slug}
              onClick={() => choose(slug)}
              className={`min-h-11 shrink-0 rounded-full px-4 text-md font-semibold ${category === slug ? 'bg-home-night text-white' : 'bg-ink-100 text-ink-950 hover:bg-ink-200'}`}
            >
              {tr(name)}
            </button>
          ))}
        </div>
      )}
      {failed && <ErrorState className="mb-6" title={tr('Could not load. Try again.')} onRetry={() => void load(category, 1)} />}
      {!list && !failed && <div className="skeleton h-72 !rounded-3xl" />}
      {list && (
        <div aria-busy={busy} className={busy && page === 1 ? 'opacity-60' : ''}>
          <IdeaWall ideas={list.items} />
        </div>
      )}
      {list?.items.length === 0 && !busy && (
        <EmptyState
          icon={Images}
          title={tr('No photos here yet')}
          body={tr('New work comes soon. You can already tell us what you need.')}
          action={<Link href="/requests/new" className="btn-primary">{tr('Post your job')}</Link>}
        />
      )}
      {list && list.items.length > 0 && list.items.length < list.total && (
        <button type="button" disabled={busy} onClick={() => void load(category, page + 1)} className="btn-secondary mx-auto mt-4 flex">
          {tr('Show more')}
        </button>
      )}
    </main>
  );
}
