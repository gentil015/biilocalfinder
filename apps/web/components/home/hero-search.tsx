'use client';

import { useId, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Search } from 'lucide-react';
import { interactionsApi, isLoggedIn } from '@/lib/api';
import { useI18n } from '@/components/locale-provider';
import { PlaceInput, ServiceInput } from '@/components/service-input';

/** From this many words on, people are describing a job, not naming a service. */
const SENTENCE_WORDS = 5;

/**
 * What and where. A few words search the marketplace; a sentence goes to "Find
 * for me", which understands plain language. The visitor need not know that.
 */
export function HeroSearch() {
  const router = useRouter();
  const { translateMessage: tr } = useI18n();
  const uid = useId();
  const [query, setQuery] = useState('');
  const [place, setPlace] = useState('');

  function go(event: React.FormEvent) {
    event.preventDefault();
    const text = query.trim();
    const where = place.trim();
    if (text && isLoggedIn()) void interactionsApi.record({ type: 'SEARCH', metadata: { query: text } });
    if (text.split(/\s+/).length >= SENTENCE_WORDS) {
      router.push(`/find?q=${encodeURIComponent(where ? `${text}, ${where}` : text)}`);
      return;
    }
    const params = new URLSearchParams();
    if (text) params.set('q', text);
    if (where) params.set('location', where);
    router.push(params.size ? `/search?${params}` : '/search');
  }

  return (
    <form role="search" onSubmit={go} className="grid gap-3 rounded-2xl bg-surface p-4 text-ink-900 md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto] md:items-end">
      <div>
        <label htmlFor={`${uid}-what`} className="label">
          {tr('What do you need?')}
        </label>
        <ServiceInput id={`${uid}-what`} value={query} onChange={setQuery} placeholder={tr('e.g. plumber')} />
      </div>
      <div>
        <label htmlFor={`${uid}-where`} className="label">
          {tr('Where?')}
        </label>
        <PlaceInput id={`${uid}-where`} value={place} onChange={setPlace} />
      </div>
      <button type="submit" className="btn-primary btn-lg md:h-11">
        <Search className="h-5 w-5" aria-hidden="true" />
        {tr('Search')}
      </button>
    </form>
  );
}
