'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ChevronDown } from 'lucide-react';
import { useI18n } from '@/components/locale-provider';
import { LOCALES, loadLocale, messagesFor, type LocaleCode, type MessageKey } from '@/lib/locales';
import { CURRENT_TERMS_VERSION } from '@/lib/legal';

const SECTIONS = Array.from({ length: 17 }, (_, index) => {
  const number = index + 1;
  return {
    number,
    titleKey: `legal.terms.section.${number}` as MessageKey,
    bodyKey: `legal.terms.body.${number}` as MessageKey,
  };
});

export default function TermsPage() {
  const { locale } = useI18n();
  const [termsLocale, setTermsLocale] = useState<LocaleCode>(locale);
  const [messages, setMessages] = useState(() => messagesFor(locale));

  useEffect(() => {
    setTermsLocale(locale);
  }, [locale]);

  useEffect(() => {
    let active = true;
    loadLocale(termsLocale)
      .catch(() => undefined)
      .then(() => {
        if (active) setMessages(messagesFor(termsLocale));
      });
    return () => {
      active = false;
    };
  }, [termsLocale]);

  const text = (key: MessageKey) => messages[key];

  return (
    <main className="page-shell py-6 md:py-12">
      <header className="max-w-3xl">
        <h1 className="page-title">{text('legal.terms.title')}</h1>
        <p className="body-text mt-3 max-w-prose">{text('legal.terms.intro')}</p>
        <dl className="mt-5 flex flex-wrap gap-x-8 gap-y-3 text-md">
          {[
            [text('legal.terms.version'), CURRENT_TERMS_VERSION],
            [text('legal.terms.effective'), text('legal.terms.effectiveDate')],
            [text('legal.terms.updated'), text('legal.terms.updatedDate')],
          ].map(([label, value]) => (
            <div key={label}>
              <dt className="text-sm text-ink-600">{label}</dt>
              <dd className="font-semibold text-ink-950">{value}</dd>
            </div>
          ))}
        </dl>
      </header>

      <div className="scroll-x mt-6 flex gap-2" role="group" aria-label={text('legal.terms.language')}>
        {LOCALES.map((option) => (
          <button
            key={option.code}
            type="button"
            lang={option.code}
            aria-pressed={termsLocale === option.code}
            onClick={() => setTermsLocale(option.code)}
            className={`shrink-0 whitespace-nowrap ${termsLocale === option.code ? 'chip-active' : 'chip-interactive'}`}
          >
            {option.nativeName}
          </button>
        ))}
      </div>

      <aside className="alert alert-warning mt-6 max-w-3xl" aria-labelledby="terms-draft-title">
        <div>
          <h2 id="terms-draft-title" className="font-semibold">{text('legal.terms.legalNoticeTitle')}</h2>
          <p className="mt-1">{text('legal.terms.legalNotice')}</p>
        </div>
      </aside>

      <div className="mt-8 grid items-start gap-8 lg:grid-cols-[17rem_minmax(0,1fr)] lg:gap-14">
        <TermsContents label={text('legal.terms.contents')} items={SECTIONS.map(({ number, titleKey }) => ({ number, title: text(titleKey) }))} />
        <article className="min-w-0 max-w-prose" lang={termsLocale}>
          {SECTIONS.map(({ number, titleKey, bodyKey }) => (
            <section key={number} id={`terms-section-${number}`} className="scroll-mt-24 border-b border-ink-200 py-6 first:pt-0" aria-labelledby={`terms-heading-${number}`}>
              <h2 id={`terms-heading-${number}`} className="section-title">
                <span className="tabular mr-1 text-ink-600">{number}.</span> {text(titleKey)}
              </h2>
              <p className="mt-2.5 whitespace-pre-line leading-7 text-ink-800">{text(bodyKey)}</p>
            </section>
          ))}
          <section className="py-6">
            <h2 className="card-title">{text('legal.terms.privacyUnavailableTitle')}</h2>
            <p className="body-text mt-1.5">{text('legal.terms.privacyUnavailable')}</p>
          </section>
          <div className="flex flex-wrap gap-x-6">
            <Link href="/account/reports" className="btn-link">{text('legal.terms.reportLink')}</Link>
            <a href="#main-content" className="btn-link">{text('legal.terms.backToTop')}</a>
          </div>
        </article>
      </div>
    </main>
  );
}

/** Folded on a phone, always open beside the text on a computer. */
function TermsContents({ label, items }: { label: string; items: { number: number; title: string }[] }) {
  const list = (
    <ol>
      {items.map(({ number, title }) => (
        <li key={number}>
          <a href={`#terms-section-${number}`} className="flex min-h-11 items-center gap-2.5 text-md text-ink-700 hover:text-ink-950 hover:underline">
            <span className="tabular w-6 shrink-0 text-right text-ink-600">{number}.</span>
            {title}
          </a>
        </li>
      ))}
    </ol>
  );
  return (
    <>
      <details className="group surface-card lg:hidden">
        <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between px-4 font-semibold text-ink-950 [&::-webkit-details-marker]:hidden">
          {label}
          <ChevronDown className="h-5 w-5 text-ink-500 transition-transform group-open:rotate-180" aria-hidden="true" />
        </summary>
        <nav aria-label={label} className="border-t border-ink-200 px-3 py-2">{list}</nav>
      </details>
      <nav aria-label={label} className="sticky top-24 hidden max-h-[calc(100dvh-8rem)] overflow-y-auto lg:block">
        <h2 className="card-title mb-2">{label}</h2>
        {list}
      </nav>
    </>
  );
}
