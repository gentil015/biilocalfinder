'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Check, Plus, Search, X } from 'lucide-react';
import { DynamicAttributeForm } from '@/components/attributes/dynamic-attribute-form';
import { useI18n } from '@/components/locale-provider';
import { AMOUNT_TYPES, type PriceType } from '@/components/price-fields';
import Link from '@/components/link';
import { ServiceMissing } from '@/components/service-missing';
import { categoriesApi, servicesApi } from '@/lib/api';
import { tradeFor } from '@/lib/trades';

/** What people offer most comes first. */
const GROUPS = ['home-services', 'events', 'transport', 'technology', 'animals', 'beauty', 'lessons', 'music-film', 'business'];

/** Every trade has one general service. It lets someone start with "Plumbing" and choose exact services later. */
export const isGeneral = (service: { slug?: string | null } | undefined) => service?.slug === 'general';

interface Pick {
  amount: string;
  priceType: PriceType;
}

interface Options {
  /** How many more services the plan allows. Null: no limit, or not known. */
  slots?: number | null;
  /** Services this provider already offers. */
  taken?: string[];
}

/** The services a provider picks, with a price for each. Without a price, it is agreed with the client. */
export function useServiceChoice({ slots = null, taken = [] }: Options = {}) {
  const [services, setServices] = useState<any[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [picks, setPicks] = useState<Record<string, Pick>>({});
  // Questions belong to a trade, so each is asked once for all its services.
  const [questions, setQuestions] = useState<Record<string, any[]>>({});
  const [answers, setAnswers] = useState<Record<string, unknown>>({});

  const load = useCallback(() => {
    setFailed(false);
    servicesApi.list().then(setServices).catch(() => setFailed(true));
  }, []);
  useEffect(load, [load]);

  const picked = useMemo(() => (services ?? []).filter((service) => picks[service.id]), [services, picks]);
  const trades = useMemo(() => [...new Set(picked.filter((service) => !isGeneral(service)).map((service): string => service.categoryId))], [picked]);

  const asked = useRef(new Set<string>());
  useEffect(() => {
    for (const id of trades) {
      if (asked.current.has(id)) continue;
      asked.current.add(id);
      categoriesApi
        .attributes(id)
        .then((list) => setQuestions((now) => ({ ...now, [id]: list })))
        // Asked again the next time this trade is picked.
        .catch(() => asked.current.delete(id));
    }
  }, [trades]);

  const required = (trade: string) => (questions[trade] ?? []).filter((question) => question.isRequired);

  return {
    services,
    failed,
    load,
    picks,
    picked,
    trades,
    questions,
    answers,
    taken,
    slots,
    full: slots != null && picked.length >= slots,
    required,
    toggle: (id: string) =>
      setPicks(({ [id]: before, ...others }) => {
        if (before) return others;
        // An exact service takes the place of the general one of its trade.
        const { slug, categoryId } = (services ?? []).find((service) => service.id === id) ?? {};
        const general = slug !== 'general' && (services ?? []).find((service) => isGeneral(service) && service.categoryId === categoryId);
        if (general) delete others[general.id];
        return { ...others, [id]: { amount: '', priceType: 'STARTING_FROM' } };
      }),
    price: (id: string, patch: Partial<Pick>) => setPicks((now) => ({ ...now, [id]: { ...(now[id] ?? { amount: '', priceType: 'STARTING_FROM' }), ...patch } })),
    answer: (id: string, value: unknown) => setAnswers((now) => ({ ...now, [id]: value })),
    /** What is still missing, in the reader's language. */
    problem(tr: (text: string) => string): string | null {
      if (!picked.length) return tr('Choose a service.');
      const wrong = picked.find((service) => picks[service.id].amount !== '' && !(Number(picks[service.id].amount) > 0));
      if (wrong) return `${tr(wrong.name)}: ${tr('Enter a price above zero.')}`;
      const missing = trades.flatMap(required).find((question) => answers[question.id] == null || answers[question.id] === '');
      return missing ? `${tr('Please answer:')} ${tr(missing.name)}` : null;
    },
    /** Ready to send, one for each service. */
    offerings: () =>
      picked.map((service) => {
        const { amount, priceType } = picks[service.id];
        const own = (isGeneral(service) ? [] : (questions[service.categoryId] ?? [])).filter((question) => answers[question.id] != null && answers[question.id] !== '');
        return {
          serviceId: service.id as string,
          priceType: amount ? priceType : ('CUSTOM_QUOTE' as const),
          basePrice: amount ? Number(amount) : null,
          attributeValues: Object.fromEntries(own.map((question) => [question.id, answers[question.id]])),
        };
      }),
  };
}

export type ServiceChoice = ReturnType<typeof useServiceChoice>;

/** Tap your trade and that is enough. Exact services and prices are for those who want them. */
export function ServiceChooser({ choice }: { choice: ServiceChoice }) {
  const { translateMessage: tr } = useI18n();
  const { services, picks, picked, trades, taken, full, slots } = choice;
  const [trade, setTrade] = useState<string | null>(null);
  // After the first choice the pictures fold away, so the next step is in sight.
  const [more, setMore] = useState(false);
  const yours = useRef<HTMLElement>(null);
  const [query, setQuery] = useState('');
  const [found, setFound] = useState<{ query: string; ids: string[] } | null>(null);
  const needle = query.trim().toLowerCase();
  const search = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (needle.length < 2) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      // Knows that "umuplombiye" means Pipe repair.
      servicesApi
        .idsFor(needle)
        .catch(() => [])
        .then((ids) => !cancelled && setFound({ query: needle, ids }));
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [needle]);

  const allTrades = useMemo(() => {
    const map = new Map<string, { id: string; name: string; rank: number }>();
    for (const { categoryId, category } of services ?? []) {
      const rank = GROUPS.findIndex((group) => category?.slug?.startsWith(group));
      if (category) map.set(categoryId, { id: categoryId, name: category.name, rank: rank < 0 ? GROUPS.length : rank });
    }
    return [...map.values()].sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name));
  }, [services]);
  const nameOf = (id: string) => allTrades.find((item) => item.id === id)?.name ?? '';

  const searching = needle.length >= 2;
  const waiting = searching && found?.query !== needle;
  const shown = (services ?? []).filter((service) =>
    searching
      ? `${service.name} ${tr(service.name)} ${service.category?.name} ${tr(service.category?.name ?? '')}`.toLowerCase().includes(needle) || (!waiting && found!.ids.includes(service.id))
      : service.categoryId === trade && !isGeneral(service),
  );
  // The closest first: a service whose own name has the words, then in the server's order.
  if (searching && !waiting) shown.sort((a, b) => found!.ids.indexOf(a.id) - found!.ids.indexOf(b.id));
  // Someone who types "plumber" can tick the whole trade.
  if (searching) shown.sort((a, b) => Number(isGeneral(b)) - Number(isGeneral(a)));
  const generalOf = (id: string) => (services ?? []).find((service) => isGeneral(service) && service.categoryId === id);
  const exact = picked.filter((service) => !isGeneral(service));

  /** One tap picks the trade. With exact services already there, it opens them. */
  function tap(id: string) {
    const general = generalOf(id);
    if (!general || taken.includes(general.id) || exact.some((service) => service.categoryId === id)) setTrade(id);
    else {
      choice.toggle(general.id);
      setMore(false);
      if (!picks[general.id]) requestAnimationFrame(() => yours.current?.scrollIntoView({ block: 'center' }));
    }
  }
  const folded = picked.length > 0 && !more && !trade && !searching;

  if (choice.failed) {
    return (
      <div className="alert alert-error" role="alert">
        <p>
          {tr('We could not load the services.')}{' '}
          <button type="button" onClick={choice.load} className="font-semibold underline underline-offset-4">{tr('Try again')}</button>
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <div hidden={folded}>
        <label htmlFor="service-search" className="mb-1.5 block text-sm font-semibold text-ink-900">{tr('What work do you do?')}</label>
        <p className="mb-2 text-sm text-ink-600">{tr('Tap your work. One is enough to start.')}</p>
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-500" aria-hidden="true" />
          <input
            ref={search}
            id="service-search"
            autoComplete="off"
            enterKeyHint="search"
            value={query}
            placeholder={tr('e.g. plumber, cleaning, photos')}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => event.key === 'Enter' && event.preventDefault()}
            className="!pl-11 !pr-11"
          />
          {query && (
            <button type="button" aria-label={tr('Clear')} onClick={() => { setQuery(''); search.current?.focus(); }} className="absolute right-0 top-0 flex h-full w-11 items-center justify-center text-ink-600">
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        {!services ? (
          <p className="mt-3 text-sm text-ink-600">{tr('Loading services…')}</p>
        ) : !searching && !trade ? (
          <ul className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
            {allTrades.map((item) => {
              const count = picked.filter((service) => service.categoryId === item.id).length;
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    aria-pressed={count > 0}
                    disabled={full && !count && !!generalOf(item.id) && !taken.includes(generalOf(item.id).id)}
                    onClick={() => tap(item.id)}
                    className={`relative flex h-full w-full flex-col items-center gap-1 rounded-2xl bg-ink-100 px-0.5 py-2.5 text-center text-xs font-semibold leading-tight text-ink-950 hover:bg-ink-200 disabled:opacity-50 ${count ? 'ring-2 ring-inset ring-ink-950' : ''}`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={tradeFor(item.name)} alt="" width={420} height={420} loading="lazy" className="h-14 w-14 object-contain" />
                    {tr(item.name)}
                    {count > 0 && (
                      <span className="absolute right-1.5 top-1.5 flex h-6 min-w-6 items-center justify-center rounded-full bg-ink-950 px-1 text-white">
                        {exact.some((service) => service.categoryId === item.id) ? count : <Check className="h-4 w-4" aria-hidden="true" />}
                        <span className="sr-only"> {tr('chosen')}</span>
                      </span>
                    )}
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <fieldset className="mt-3">
            <legend className="sr-only">{tr('Tick everything you do')}</legend>
            {!searching && (
              <div className="mb-2 flex items-center justify-between gap-3">
                <p className="text-md font-semibold text-ink-950">{tr(nameOf(trade!))}</p>
                <button type="button" onClick={() => setTrade(null)} className="btn-link inline-flex min-h-11 items-center gap-1.5 text-sm">
                  <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                  {tr('All work')}
                </button>
              </div>
            )}
            {shown.length > 0 && <p className="mb-2 text-sm text-ink-600">{tr('Tick everything you do')}</p>}
            <ul className="divide-y divide-ink-200 rounded-2xl border border-ink-200">
              {shown.map((service) => {
                const on = !!picks[service.id];
                const has = taken.includes(service.id);
                // It takes the place of the general service, so there is room for it.
                const closed = full && !on && !(!isGeneral(service) && picks[generalOf(service.categoryId)?.id]);
                return (
                  <li key={service.id}>
                    <label className={`flex min-h-12 items-center gap-3 px-4 py-2.5 text-md ${has || closed ? 'text-ink-500' : 'cursor-pointer text-ink-950'}`}>
                      <input type="checkbox" checked={on || has} disabled={has || closed} onChange={() => choice.toggle(service.id)} className="h-5 w-5 shrink-0" />
                      <span className="min-w-0 flex-1">
                        {tr(service.name)}
                        {searching && service.category && <span className="block text-sm text-ink-600">{tr(service.category.name)}</span>}
                      </span>
                      {has && <span className="text-sm">{tr('Already added')}</span>}
                    </label>
                  </li>
                );
              })}
            </ul>
            {searching && shown.length === 0 && <p className="text-sm text-ink-700" role="status">{tr(waiting ? 'Searching…' : 'No matching service')}</p>}
          </fieldset>
        )}
        </div>
        {full && (
          <p className="mt-3 rounded-lg bg-home-mist px-4 py-3 text-sm text-ink-800" role="status">
            {slots === 0 ? (
              <>
                {tr('Your plan has no room for more services.')}{' '}
                <Link href="/provider/offerings" className="font-semibold underline underline-offset-4">{tr('Get more services')}</Link>
              </>
            ) : (
              <>
                {tr('Your plan has room for this many new services:')} <strong>{slots}</strong>. {tr('Remove one to choose another.')}
              </>
            )}
          </p>
        )}
        {picked.length === 0 && <ServiceMissing />}
      </div>

      {picked.length > 0 && (
        <section ref={yours} aria-labelledby="picked-heading">
          <h3 id="picked-heading" className="flex items-center gap-2 text-md font-semibold text-ink-950">
            <Check className="h-5 w-5" aria-hidden="true" />
            {tr('Your choice')} ({picked.length})
          </h3>
          {exact.length > 0 && <p className="mt-1 text-sm text-ink-600">{tr('Write a price if you have one. If you leave it empty, you agree on it with the client.')}</p>}
          <ul className="mt-3 space-y-3">
            {picked.map((service) => {
              const { amount, priceType } = picks[service.id];
              if (isGeneral(service)) {
                const name = tr(service.category?.name ?? service.name);
                return (
                  <li key={service.id} className="rounded-2xl border border-ink-200 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <p className="min-w-0 font-semibold text-ink-950">{name}</p>
                      <button type="button" aria-label={`${tr('Remove')}: ${name}`} onClick={() => choice.toggle(service.id)} className="icon-btn -mr-2 h-11 w-11 shrink-0 rounded-lg">
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                    <p className="text-sm text-ink-600">{tr('This is enough to start. You can choose exact services later.')}</p>
                    <button
                      type="button"
                      aria-label={`${tr('Choose exact services now')}: ${name}`}
                      onClick={() => {
                        setQuery('');
                        setTrade(service.categoryId);
                        document.getElementById('service-search')?.scrollIntoView({ block: 'center' });
                      }}
                      className="btn-link mt-1 inline-flex min-h-11 items-center text-sm"
                    >
                      {tr('Choose exact services now')}
                    </button>
                  </li>
                );
              }
              return (
                <li key={service.id} className="rounded-2xl border border-ink-200 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="min-w-0 font-semibold text-ink-950">{tr(service.name)}</p>
                    <button type="button" aria-label={`${tr('Remove')}: ${tr(service.name)}`} onClick={() => choice.toggle(service.id)} className="icon-btn -mr-2 h-11 w-11 shrink-0 rounded-lg">
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                  <div className="mt-1 grid grid-cols-[2fr_3fr] gap-2">
                    <input
                      type="number"
                      inputMode="numeric"
                      min={1}
                      value={amount}
                      placeholder={tr('Price (RWF)')}
                      aria-label={`${tr('Price (RWF)')}: ${tr(service.name)}`}
                      onChange={(event) => choice.price(service.id, { amount: event.target.value })}
                    />
                    {amount ? (
                      <select className="!px-3 text-sm" value={priceType} aria-label={`${tr('How do you charge?')} ${tr(service.name)}`} onChange={(event) => choice.price(service.id, { priceType: event.target.value as PriceType })}>
                        {AMOUNT_TYPES.map((option) => (
                          <option key={option.value} value={option.value}>{tr(option.label)}</option>
                        ))}
                      </select>
                    ) : (
                      <p className="self-center text-sm text-ink-600">{tr('Agree with the client')}</p>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
          {folded && !full && (
            <button type="button" onClick={() => { setMore(true); requestAnimationFrame(() => search.current?.scrollIntoView({ block: 'center' })); }} className="btn-secondary mt-3">
              <Plus className="h-4 w-4" aria-hidden="true" />
              {tr('Add other work')}
            </button>
          )}
        </section>
      )}

      {trades.map((id) => (
        <DynamicAttributeForm
          key={id}
          attributes={choice.required(id).map((question) => ({ ...question, name: trades.length > 1 ? `${tr(nameOf(id))}: ${tr(question.name)}` : tr(question.name) }))}
          values={choice.answers}
          onChange={choice.answer}
        />
      ))}
    </div>
  );
}
