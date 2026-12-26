'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, Mic, MicOff, Search, Sparkles } from 'lucide-react';
import { HeroSearch } from '@/components/home/hero-search';
import { useI18n } from '@/components/locale-provider';
import { useDictation } from '@/components/use-dictation';
import { interactionsApi, isLoggedIn } from '@/lib/api';

// Each one finds real providers today. Check that again before changing them.
// `service` is how the matching service is named, whatever the page language.
const EXAMPLES = [
  { text: 'I need a photographer for my wedding in Kigali', service: /photograph/i },
  { text: 'I need someone to edit my video', service: /video/i },
  { text: 'I need someone to build an app for my business', service: /\bapps?\b|software/i },
];

/** Types the examples into the empty box, one time through, until the visitor starts. */
function useTypedExamples(examples: string[], running: boolean) {
  const all = examples.join('\n');
  const [typed, setTyped] = useState<{ line: number; text: string } | null>(null);
  useEffect(() => {
    if (!running || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setTyped(null);
      return;
    }
    const list = all.split('\n');
    let line = 0;
    let letters = 0;
    let wait = 0;
    const timer = window.setInterval(() => {
      if (wait > 0) return void (wait -= 1);
      letters += 1;
      setTyped({ line, text: list[line].slice(0, letters) });
      if (letters < list[line].length) return;
      if (line === list.length - 1) return window.clearInterval(timer);
      line += 1;
      letters = 0;
      wait = 45;
    }, 45);
    return () => window.clearInterval(timer);
  }, [all, running]);
  return typed ?? { line: 0, text: examples[0] };
}

/**
 * The first thing on the home page: say it in your own words and the AI looks
 * for providers ("Find for me"), or switch to the plain search.
 */
export function AskAi({ onTopic }: { onTopic?: (service: RegExp | null) => void }) {
  const router = useRouter();
  const { locale, translateMessage: tr } = useI18n();
  const id = useId();
  const box = useRef<HTMLTextAreaElement>(null);
  const [mode, setMode] = useState<'ai' | 'search'>('ai');
  const [text, setText] = useState('');
  const [touched, setTouched] = useState(false);
  const { supported, listening, error, toggle } = useDictation(locale, setText);
  const examples = EXAMPLES.map((example) => tr(example.text));
  const shown = useTypedExamples(examples, mode === 'ai' && !touched && !text);
  const [pointed, setPointed] = useState<number | null>(null);
  const line = pointed ?? (mode === 'ai' && !text ? shown.line : null);

  useEffect(() => {
    onTopic?.(line === null ? null : EXAMPLES[line].service);
  }, [line, onTopic]);

  function ask(sentence: string) {
    const need = sentence.trim();
    if (!need) return box.current?.focus();
    if (isLoggedIn()) void interactionsApi.record({ type: 'SEARCH', metadata: { query: need } });
    router.push(`/find?q=${encodeURIComponent(need)}`);
  }

  const tab = (active: boolean) =>
    `inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2 sm:gap-2 sm:px-4 text-md font-semibold transition-colors ${
      active ? 'bg-surface text-ink-950 shadow-sm' : 'text-ink-600 hover:text-ink-950'
    }`;

  return (
    <div>
      <div className="hero-box rounded-3xl bg-surface p-3 text-left text-ink-900 shadow-2xl ring-1 ring-white/40 transition-shadow focus-within:ring-4 focus-within:ring-sun/70 sm:p-4">
        <div role="group" aria-label={tr('How do you want to look?')} className="flex gap-1 rounded-lg bg-ink-100 p-1 sm:w-fit">
          <button type="button" aria-pressed={mode === 'ai'} onClick={() => setMode('ai')} className={tab(mode === 'ai')}>
            <Sparkles className="h-5 w-5 text-brand-700 max-[359px]:hidden" aria-hidden="true" />
            {tr('Ask AI')}
          </button>
          <button type="button" aria-pressed={mode === 'search'} onClick={() => setMode('search')} className={tab(mode === 'search')}>
            <Search className="h-5 w-5 max-[359px]:hidden" aria-hidden="true" />
            {tr('Search')}
          </button>
        </div>

        {mode === 'search' ? (
          <div className="px-1 pb-1 pt-4">
            <HeroSearch />
          </div>
        ) : (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              ask(text);
            }}
            className="px-1 pt-4 sm:px-2"
          >
            <label htmlFor={id} className="text-md font-medium text-ink-600">
              {tr('Tell the AI what you need. It finds the right people for you.')}
            </label>
            <textarea
              ref={box}
              id={id}
              rows={2}
              maxLength={500}
              value={text}
              placeholder={shown.text}
              onFocus={() => setTouched(true)}
              onChange={(event) => setText(event.target.value)}
              onKeyDown={(event) => {
                if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
                event.preventDefault();
                ask(text);
              }}
              className="mt-1 !min-h-[4.5rem] w-full resize-none !border-0 !bg-transparent !px-0 !py-1 font-display !text-xl font-semibold !leading-snug placeholder:font-normal placeholder:text-ink-500 !shadow-none !outline-none !ring-0 sm:!text-2xl"
            />
            {error && <p className="error-text mb-2" role="alert">{tr(error)}</p>}
            <div className="flex items-center justify-between gap-3">
              {supported ? (
                <button
                  type="button"
                  onClick={() => {
                    setTouched(true);
                    toggle();
                  }}
                  aria-pressed={listening}
                  className={`btn-secondary ${listening ? 'border-danger-500 text-danger-700' : ''}`}
                >
                  {listening ? <MicOff className="h-5 w-5" aria-hidden="true" /> : <Mic className="h-5 w-5" aria-hidden="true" />}
                  {tr(listening ? 'Stop listening' : 'Speak')}
                </button>
              ) : (
                <span />
              )}
              <button type="submit" className="btn-primary btn-lg">
                {tr('Find for me')}
                <ArrowRight className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
          </form>
        )}
      </div>

      {mode === 'ai' && (
        <>
          <div
            className="-mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:justify-center sm:px-0"
            role="group"
            aria-label={tr('Try an example')}
          >
            {examples.map((example, index) => (
              <button
                key={example}
                type="button"
                onClick={() => ask(example)}
                onPointerEnter={() => setPointed(index)}
                onPointerLeave={() => setPointed(null)}
                onFocus={() => setPointed(index)}
                onBlur={() => setPointed(null)}
                className="min-h-11 shrink-0 rounded-lg border border-white/30 bg-home-forest/60 px-3 py-2 text-left text-sm font-medium text-white transition-colors hover:border-sun-300 hover:bg-home-forest"
              >
                {example}
              </button>
            ))}
          </div>
          <p className="mx-auto mt-3 max-w-2xl text-center text-sm text-white">
            {tr('You choose who to contact. The AI never books by itself. An outside AI service reads your words, so do not write passwords or ID numbers.')}
          </p>
        </>
      )}
    </div>
  );
}
