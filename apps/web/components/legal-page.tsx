'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { LegalContents } from '@/components/legal-contents';
import { useI18n } from '@/components/locale-provider';
import { LOCALES, type LocaleCode } from '@/lib/locales';
import type { LegalText } from '@/lib/legal-text';
import { SUPPORT_EMAIL, SUPPORT_PHONE } from '@/lib/seo';

export type LegalTexts = Partial<Record<LocaleCode, () => Promise<{ default: LegalText }>>>;

/** The Terms, the Privacy Policy and the page about AI assistants: English first, other languages when asked. */
export function LegalPage({ english, texts, version, children }: { english: LegalText; texts: LegalTexts; version?: string; children?: ReactNode }) {
  const { locale } = useI18n();
  const [language, setLanguage] = useState<LocaleCode>(locale);
  const [shown, setShown] = useState<{ language: LocaleCode; text: LegalText }>({ language: 'en', text: english });
  const { text } = shown;

  useEffect(() => setLanguage(locale), [locale]);

  useEffect(() => {
    let active = true;
    const load = texts[language];
    if (!load) setShown({ language: 'en', text: english });
    else load().then((file) => active && setShown({ language, text: file.default })).catch(() => undefined);
    return () => {
      active = false;
    };
  }, [language, english, texts]);

  return (
    <main className="page-shell py-6 md:py-12" lang={shown.language}>
      <header className="max-w-3xl">
        <h1 className="page-title">{text.title}</h1>
        <p className="body-text mt-3 max-w-prose">{text.intro}</p>
        <p className="mt-3 text-sm text-ink-600">{version && `${text.version} ${version} · `}{text.updated}: {text.date}</p>
      </header>

      <div className="scroll-x mt-6 flex gap-2" role="group" aria-label={text.language}>
        {LOCALES.map((option) => (
          <button
            key={option.code}
            type="button"
            lang={option.code}
            aria-pressed={language === option.code}
            onClick={() => setLanguage(option.code)}
            className={`shrink-0 whitespace-nowrap ${language === option.code ? 'chip-active' : 'chip-interactive'}`}
          >
            {option.nativeName}
          </button>
        ))}
      </div>

      <div className="mt-8 grid items-start gap-8 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-14">
        <LegalContents label={text.contents} items={text.sections.map(({ id, title }, index) => ({ href: `#${id}`, number: index + 1, title }))} />
        <article className="min-w-0 max-w-prose">
          {text.sections.map((section) => (
            <section key={section.id} id={section.id} className="scroll-mt-24 border-b border-ink-200 py-6 first:pt-0" aria-labelledby={`${section.id}-title`}>
              <h2 id={`${section.id}-title`} className="section-title">{section.title}</h2>
              {section.text && <p className="mt-2.5 leading-7 text-ink-800">{withContact(section.text)}</p>}
              {section.items && (
                <ul className="mt-2.5 list-disc space-y-2 pl-5 leading-7 text-ink-800 marker:text-ink-500">
                  {section.items.map((item) => <li key={item}>{withContact(item)}</li>)}
                </ul>
              )}
              {section.after && <p className="mt-3 leading-7 text-ink-800">{withContact(section.after)}</p>}
            </section>
          ))}
          <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
            <a href={`mailto:${SUPPORT_EMAIL}`} className="btn-primary">{text.write}</a>
            {children}
          </div>
        </article>
      </div>
    </main>
  );
}

const LINK = 'font-semibold underline underline-offset-4 [overflow-wrap:anywhere]';

/** What an AI assistant connects to. */
const MCP_ADDRESS = 'https://api.biilocalfinder.com/api/mcp';

/** Puts our real email and phone number, as links, where the text names them. */
function withContact(text: string): ReactNode[] {
  return text.split(/(\{email\}|\{phone\}|\{address\})/).map((part, index) => {
    if (part === '{email}') return <a key={index} href={`mailto:${SUPPORT_EMAIL}`} className={LINK}>{SUPPORT_EMAIL}</a>;
    if (part === '{phone}') return <a key={index} href={`tel:${SUPPORT_PHONE.replace(/\s/g, '')}`} className={`${LINK} whitespace-nowrap`}>{SUPPORT_PHONE}</a>;
    if (part === '{address}') return <code key={index} className="rounded bg-ink-100 px-1.5 py-0.5 text-sm text-ink-950 [overflow-wrap:anywhere]">{MCP_ADDRESS}</code>;
    return part;
  });
}
