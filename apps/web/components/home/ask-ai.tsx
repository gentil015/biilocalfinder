'use client';

import { useEffect, useId, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, Mic, MicOff, Sparkles } from 'lucide-react';
import { useI18n } from '@/components/locale-provider';
import { SpeakKinyarwanda, useCanSpeakKinyarwanda } from '@/components/speak-kinyarwanda';
import { useDictation } from '@/components/use-dictation';
import { interactionsApi, isLoggedIn } from '@/lib/api';

// Each one finds real providers today. Check that again before changing them.
// `service` is how the matching service is named, whatever the page language.
const EXAMPLES = [
  { text: 'I need a photographer for my wedding in Kigali', service: /photograph/i },
  { text: 'I need someone to edit my video', service: /video/i },
  { text: 'I need someone to build an app for my business', service: /\bapps?\b|software/i },
];

/** From this many words on, people are describing a job, not naming a service. */
const SENTENCE_WORDS = 5;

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
 * The first thing on the home page: one box. A few words search the marketplace;
 * a sentence goes to the AI ("Find for me"). The visitor need not know that.
 */
export function AskAi({ onTopic }: { onTopic?: (service: RegExp | null) => void }) {
  const router = useRouter();
  const { locale, translateMessage: tr } = useI18n();
  const id = useId();
  const box = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState('');
  const [touched, setTouched] = useState(false);
  const { supported, listening, error, toggle } = useDictation(locale, setText);
  // Browsers do not know Kinyarwanda; our own speech server does.
  const ownSpeech = useCanSpeakKinyarwanda() && locale === 'rw';
  const examples = EXAMPLES.map((example) => tr(example.text));
  const shown = useTypedExamples(examples, !touched && !text);
  const line = text ? null : shown.line;

  useEffect(() => {
    onTopic?.(line === null ? null : EXAMPLES[line].service);
  }, [line, onTopic]);

  function ask(sentence: string) {
    const need = sentence.trim();
    if (!need) return box.current?.focus();
    if (isLoggedIn()) void interactionsApi.record({ type: 'SEARCH', metadata: { query: need } });
    router.push(`/${need.split(/\s+/).length < SENTENCE_WORDS ? 'search' : 'find'}?q=${encodeURIComponent(need)}`);
  }

  return (
    <div>
      <div className="rounded-3xl border border-ink-200 bg-surface p-3 text-left text-ink-900 shadow-xl transition-colors focus-within:border-brand-700 sm:p-4">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            ask(text);
          }}
          className="px-1 pt-1 sm:px-2"
        >
          <label htmlFor={id} className="flex items-start gap-2 text-md font-medium text-ink-600">
            <Sparkles className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
            {tr('Tell the AI what you need. It finds the right people for you.')}
          </label>
          <textarea
            ref={box}
            id={id}
            // Spoken words must all be in sight to be checked.
            rows={text.length > 50 ? Math.min(7, Math.ceil(text.length / 22)) : 2}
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
          {ownSpeech && (
            <SpeakKinyarwanda
              boxId={id}
              className="mb-3"
              value={text}
              maxLength={500}
              onChange={(words) => {
                setTouched(true);
                setText(words);
              }}
            />
          )}
          {error && <p className="error-text mb-2" role="alert">{tr(error)}</p>}
          <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
            {supported && !ownSpeech ? (
              <button
                type="button"
                onClick={() => {
                  setTouched(true);
                  toggle();
                }}
                aria-pressed={listening}
                className={`btn-secondary max-[359px]:px-3.5 ${listening ? 'border-danger-500 text-danger-700' : ''}`}
              >
                {listening ? <MicOff className="h-5 w-5" aria-hidden="true" /> : <Mic className="h-5 w-5" aria-hidden="true" />}
                {tr(listening ? 'Stop listening' : 'Speak')}
              </button>
            ) : (
              <span />
            )}
            <button type="submit" className="btn-primary btn-lg max-[359px]:px-4">
              {tr('Find for me')}
              <ArrowRight className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </form>
      </div>
      <p className="mt-3 max-w-2xl text-xs text-ink-500">
        {tr('You choose who to contact. The AI never books by itself. An outside AI service reads your words, so do not write passwords or ID numbers.')}
      </p>
    </div>
  );
}
