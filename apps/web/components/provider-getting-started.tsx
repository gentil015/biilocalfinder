'use client';

import Link from '@/components/link';
import { Check, ChevronRight } from 'lucide-react';
import { useI18n } from '@/components/locale-provider';

export interface ProfileChecklistItem {
  id: string;
  label: string;
  checked: boolean;
}

/** What each missing part of a profile gives a client, and where to add it. */
const PARTS: Record<string, { todo: string; why: string; href: string }> = {
  SERVICES: { todo: 'Add your first service', why: 'Clients can only find services you list.', href: '/provider/offerings/new' },
  PRICING: { todo: 'Add your prices', why: 'Clients can filter by price.', href: '/provider/offerings' },
  LOCATION: { todo: 'Set where you work', why: 'Nearby clients see that you can reach them.', href: '/provider/service-areas' },
  AVAILABILITY: { todo: 'Set your working hours', why: 'Clients see when they can book you.', href: '/provider/availability' },
  PORTFOLIO: { todo: 'Add 3 photos of your work', why: 'Clients can see the quality before they ask.', href: '/provider/portfolio' },
  DESCRIPTION: { todo: 'Describe your business', why: 'Clients read this first on your page.', href: '/provider/profile#description' },
};

const ADVICE_HREF: Record<string, string> = {
  ADD_PORTFOLIO: '/provider/portfolio',
  ADD_SERVICES: '/provider/offerings/new',
  SET_AVAILABILITY: '/provider/availability',
  GET_VERIFIED: '/provider/verification',
  IMPROVE_CONVERSION: '/provider/portfolio',
};

/** The same advice can come from the checklist and from the insights. */
const ADVICE_PART: Record<string, string> = { ADD_PORTFOLIO: 'PORTFOLIO', SET_AVAILABILITY: 'AVAILABILITY' };

/** How complete the profile is, and exactly what is still missing. */
export function ProfileStrength({
  percent,
  checklist,
  advice,
}: {
  percent: number;
  checklist: ProfileChecklistItem[];
  advice: { action: string; label: string }[];
}) {
  const { translateMessage: tr } = useI18n();
  if (checklist.length === 0) return null;

  const missing = checklist.filter((item) => !item.checked);
  const missingIds = new Set(missing.map((item) => item.id));
  const rows = [
    ...missing.map((item) => ({
      key: item.id,
      title: PARTS[item.id]?.todo ?? item.label,
      why: PARTS[item.id]?.why,
      href: PARTS[item.id]?.href ?? '/provider/profile',
    })),
    ...advice
      .filter((item) => !missingIds.has(ADVICE_PART[item.action] ?? '') && ADVICE_HREF[item.action])
      .map((item) => ({ key: item.action, title: item.label, why: undefined, href: ADVICE_HREF[item.action] })),
  ];

  return (
    <section className="surface-card overflow-hidden" aria-labelledby="strength-heading">
      <div className="p-5">
        <div className="flex items-baseline justify-between gap-4">
          <h2 id="strength-heading" className="section-title">
            {tr('Your profile')}
          </h2>
          <p className="tabular font-display text-h2 text-ink-950">{percent}%</p>
        </div>
        <div className="mt-3 flex gap-1" aria-hidden="true">
          {checklist.map((item) => (
            <span key={item.id} className={`h-1.5 flex-1 rounded-sm ${item.checked ? 'bg-brand-700' : 'bg-ink-200'}`} />
          ))}
        </div>
        {missing.length === 0 ? (
          <p className="body-text mt-3 flex items-center gap-2">
            <Check className="h-5 w-5 shrink-0 text-success-700" aria-hidden="true" />
            {tr('Everything clients look for is there.')}
          </p>
        ) : (
          <p className="body-text mt-3">{tr('Finish these so clients can choose you with confidence.')}</p>
        )}
      </div>
      {rows.length > 0 && (
        <ul className="divide-y divide-ink-200 border-t border-ink-200">
          {rows.map((row) => (
            <li key={row.key}>
              <Link href={row.href} className="flex min-h-14 items-center gap-3 px-5 py-3 hover:bg-ink-50">
                <span className="min-w-0 flex-1">
                  <span className="block text-md font-semibold text-ink-950">{tr(row.title)}</span>
                  {row.why && <span className="block text-sm text-ink-600">{tr(row.why)}</span>}
                </span>
                <ChevronRight className="h-5 w-5 shrink-0 text-ink-400" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
