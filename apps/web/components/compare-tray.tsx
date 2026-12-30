'use client';

import { useState } from 'react';
import Link from '@/components/link';
import { X } from 'lucide-react';
import { useI18n } from '@/components/locale-provider';

const MAX_COMPARE = 3;

export interface CompareSelection {
  ids: string[];
  names: Record<string, string>;
  toggle: (id: string, name: string) => void;
  isSelected: (id: string) => boolean;
  isFull: boolean;
}

// Kept in page-local state (not global/localStorage) — the compare tray is
// a one-shot "I'm looking at these 3 right now" tool, not a saved list.
export function useCompareSelection(): CompareSelection {
  const [ids, setIds] = useState<string[]>([]);
  const [names, setNames] = useState<Record<string, string>>({});

  function toggle(id: string, name: string) {
    setIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= MAX_COMPARE) return prev;
      return [...prev, id];
    });
    setNames((prev) => ({ ...prev, [id]: name }));
  }

  return { ids, names, toggle, isSelected: (id) => ids.includes(id), isFull: ids.length >= MAX_COMPARE };
}

export function CompareTray({ compare }: { compare: CompareSelection }) {
  const { translateMessage: tr } = useI18n();
  const count = compare.ids.length;
  if (count === 0) return null;

  return (
    <div className="fixed inset-x-0 bottom-[calc(3.75rem+env(safe-area-inset-bottom))] z-30 bg-home-night text-white md:bottom-6 md:left-1/2 md:right-auto md:w-[40rem] md:max-w-[calc(100vw-3rem)] md:-translate-x-1/2 md:rounded-2xl">
      <div className="animate-fade-up flex items-center gap-3 px-4 py-2">
        <ul className="scroll-x flex min-w-0 flex-1 items-center gap-2" aria-label={tr('Providers to compare')}>
          {compare.ids.map((id) => (
            <li key={id} className="flex shrink-0 items-center rounded-lg border border-white/25 pl-3 text-sm">
              <span className="max-w-32 truncate">{compare.names[id]}</span>
              <button
                type="button"
                onClick={() => compare.toggle(id, compare.names[id])}
                aria-label={`${tr('Remove')}: ${compare.names[id]}`}
                className="flex h-11 w-11 items-center justify-center text-white/75 hover:text-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
        {count < 2 ? (
          <p className="shrink-0 text-sm text-white/80">{tr('Add one more')}</p>
        ) : (
          <Link href={`/compare?ids=${compare.ids.join(',')}`} className="btn-on-dark shrink-0">
            {tr('Compare')} ({count})
          </Link>
        )}
      </div>
    </div>
  );
}
