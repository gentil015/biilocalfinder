'use client';

import { useI18n } from '@/components/locale-provider';
import type { PastClientWords } from '@/lib/api';

/** Words from before the platform. Kept apart from the reviews, and without stars. */
export function PastClients({ items }: { items: PastClientWords[] }) {
  const { translateMessage: tr, formats } = useI18n();
  if (!items.length) return null;
  return (
    <div className="mt-8">
      <h3 className="text-lg font-semibold text-ink-950">{tr('From past clients')}</h3>
      <p className="body-text mt-1">
        {tr('They say they hired this provider before BII LocalFinder. We read each one first. They do not change the stars.')}
      </p>
      <ul className="mt-3 divide-y divide-ink-200 border-t border-ink-200">
        {items.map((item) => (
          <li key={item.id} className="py-5">
            <p className="font-semibold text-ink-950">{item.name}</p>
            <p className="wrap-anywhere text-sm text-ink-600">{item.work} · {formats.date(item.wroteAt)}</p>
            <p className="wrap-anywhere mt-2 max-w-prose whitespace-pre-line text-ink-800">{item.comment}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
