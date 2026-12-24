'use client';

import { useEffect, useId, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Search } from 'lucide-react';
import { interactionsApi, isLoggedIn, servicesApi } from '@/lib/api';
import { useI18n } from '@/components/locale-provider';

/** From this many words on, people are describing a job, not naming a service. */
const SENTENCE_WORDS = 5;

/**
 * The one search box. A few words search the marketplace directly; a sentence
 * goes to "Find for me", which understands plain language. The visitor does
 * not have to know there are two ways to search.
 */
export function HeroSearch() {
  const router = useRouter();
  const { translateMessage: tr } = useI18n();
  const uid = useId();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [services, setServices] = useState<string[]>([]);

  useEffect(() => {
    servicesApi
      .list()
      .then((list: any[]) => setServices([...new Set((list ?? []).map((s) => s?.name).filter(Boolean))] as string[]))
      .catch(() => undefined);
  }, []);

  const typed = query.trim().toLowerCase();
  const matches = typed.length > 1 ? services.filter((name) => name.toLowerCase().includes(typed)).slice(0, 6) : [];
  const listOpen = open && matches.length > 0;

  function go(value: string) {
    const text = value.trim();
    setOpen(false);
    if (text && isLoggedIn()) void interactionsApi.record({ type: 'SEARCH', metadata: { query: text } });
    if (text.split(/\s+/).length >= SENTENCE_WORDS && !services.includes(text)) {
      router.push(`/find?q=${encodeURIComponent(text)}`);
      return;
    }
    router.push(text ? `/search?q=${encodeURIComponent(text)}` : '/search');
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (!listOpen) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActiveIndex((index) => (index + 1) % matches.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActiveIndex((index) => (index <= 0 ? matches.length - 1 : index - 1));
    } else if (event.key === 'Enter' && matches[activeIndex]) {
      event.preventDefault();
      go(matches[activeIndex]);
    } else if (event.key === 'Escape') {
      setOpen(false);
    }
  }

  return (
    <form
      role="search"
      className="relative"
      onSubmit={(event) => {
        event.preventDefault();
        go(query);
      }}
    >
      <div className="flex items-center gap-2 rounded-2xl bg-surface p-2 ring-1 ring-ink-200 focus-within:ring-4 focus-within:ring-home-mint/50">
        <Search className="ml-2 h-5 w-5 shrink-0 text-ink-400" aria-hidden="true" />
        <input
          id={`${uid}-input`}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
            setActiveIndex(-1);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => window.setTimeout(() => setOpen(false), 150)}
          onKeyDown={onKeyDown}
          role="combobox"
          aria-label={tr('What do you need help with?')}
          aria-expanded={listOpen}
          aria-controls={`${uid}-list`}
          aria-autocomplete="list"
          aria-activedescendant={listOpen && activeIndex >= 0 ? `${uid}-${activeIndex}` : undefined}
          placeholder={tr('e.g. plumber, or “my tap is leaking”')}
          autoComplete="off"
          enterKeyHint="search"
          maxLength={500}
          className="bare-input min-w-0 flex-1 py-2.5 text-base text-ink-900 placeholder:text-ink-400"
        />
        <button type="submit" className="btn-primary min-h-11 shrink-0 px-4">
          {tr('Search')}
        </button>
      </div>

      {listOpen && (
        <ul
          id={`${uid}-list`}
          role="listbox"
          aria-label={tr('Suggestions')}
          className="absolute inset-x-0 z-30 mt-2 overflow-hidden rounded-2xl border border-ink-200 bg-surface p-1.5 text-left shadow-xl"
        >
          {matches.map((item, index) => (
            <li
              key={item}
              id={`${uid}-${index}`}
              role="option"
              aria-selected={index === activeIndex}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => go(item)}
              className={`cursor-pointer rounded-xl px-3 py-3 text-sm font-semibold ${
                index === activeIndex ? 'bg-brand-50 text-brand-900' : 'text-ink-800 hover:bg-brand-50'
              }`}
            >
              {item}
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}
