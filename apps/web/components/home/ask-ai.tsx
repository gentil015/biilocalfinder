'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, Mic, MicOff, Search, Sparkles } from 'lucide-react';
import { HeroSearch } from '@/components/home/hero-search';
import { useI18n } from '@/components/locale-provider';
import { useDictation } from '@/components/use-dictation';
import { interactionsApi, isLoggedIn } from '@/lib/api';

// Each one finds real providers today. Check that again before changing them.
const EXAMPLES = [
  'I need a photographer for my wedding in Kigali',
  'I need someone to edit my video',
  'I need someone to build an app for my business',
];

/** Types the examples into the empty box, one time through, until the visitor starts. */
function useTypedExamples(examples: string[], running: boolean) {
  const all = examples.join('\n');
  const [typed, setTyped] = useState<string | null>(null);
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
      setTyped(list[line].slice(0, letters));
      if (letters < list[line].length) return;
      if (line === list.length - 1) return window.clearInterval(timer);
      line += 1;
      letters = 0;
      wait = 45;
    }, 45);
    return () => window.clearInterval(timer);
  }, [all, running]);
  return typed ?? examples[0];
}

/**
 * The first thing on the home page: say it in your own words and the AI looks
 * for providers ("Find for me"), or switch to the plain search.
 */
export function AskAi() {
  const router = useRouter();
  const { locale, translateMessage: tr } = useI18n();
  const id = useId();
  const box = useRef<HTMLTextAreaElement>(null);
  const [mode, setMode] = useState<'ai' | 'search'>('ai');
  const [text, setText] = useState('');
  const [touched, setTouched] = useState(false);
  const { supported, listening, error, toggle } = useDictation(locale, setText);
  const examples = EXAMPLES.map(tr);
  const placeholder = useTypedExamples(examples, mode === 'ai' && !touched && !text);

  function ask(sentence: string) {
    const need = sentence.trim();
    if (!need) return box.current?.focus();
    if (isLoggedIn()) void interactionsApi.record({ type: 'SEARCH', metadata: { query: need } });
    router.push(`/find?q=${encodeURIComponent(need)}`);
  }

  const tab = (active: boolean) =>
    `inline-flex min-h-12 items-center gap-2 rounded-t-2xl px-4 text-md font-semibold transition-colors sm:px-5 ${
      active ? 'bg-surface text-ink-950' : 'text-white/80 hover:bg-white/10 hover:text-white'
    }`;

  return (
    <div>
      <div role="group" aria-label={tr('How do you want to look?')} className="flex gap-1">
        <button type="button" aria-pressed={mode === 'ai'} onClick={() => setMode('ai')} className={tab(mode === 'ai')}>
          <Sparkles className={`h-5 w-5 ${mode === 'ai' ? 'text-brand-700' : 'text-sun'}`} aria-hidden="true" />
          {tr('Ask AI')}
        </button>
        <button type="button" aria-pressed={mode === 'search'} onClick={() => setMode('search')} className={tab(mode === 'search')}>
          <Search className="h-5 w-5" aria-hidden="true" />
          {tr('Search')}
        </button>
      </div>

      {mode === 'search' ? (
        <div className="[&>form]:rounded-tl-none">
          <HeroSearch />
        </div>
      ) : (
        <>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              ask(text);
            }}
            className="rounded-2xl rounded-tl-none bg-surface p-4 text-ink-900 ring-sun/70 transition-shadow focus-within:ring-2 sm:p-5"
          >
            <label htmlFor={id} className="font-display text-h3 text-ink-950">
              {tr('Tell the AI what you need. It finds the right people for you.')}
            </label>
            <textarea
              ref={box}
              id={id}
              rows={2}
              maxLength={500}
              value={text}
              placeholder={placeholder}
              onFocus={() => setTouched(true)}
              onChange={(event) => setText(event.target.value)}
              onKeyDown={(event) => {
                if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
                event.preventDefault();
                ask(text);
              }}
              className="mt-2 !min-h-[4.5rem] w-full resize-none !border-0 !bg-transparent !px-0 !py-1 !text-lg !shadow-none !outline-none !ring-0"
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
          <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label={tr('Try an example')}>
            {examples.map((example) => (
              <button
                key={example}
                type="button"
                onClick={() => ask(example)}
                className="min-h-11 rounded-lg border border-white/25 px-3 py-2 text-left text-sm font-medium text-white transition-colors hover:border-white/60 hover:bg-white/10"
              >
                {example}
              </button>
            ))}
          </div>
          <p className="mt-3 max-w-2xl text-sm text-white/70">
            {tr('You choose who to contact. The AI never books by itself. An outside AI service reads your words, so do not write passwords or ID numbers.')}
          </p>
        </>
      )}
    </div>
  );
}
