'use client';

import { useI18n } from '@/components/locale-provider';
interface Interest {
  categoryId: string | null;
  categoryName: string | null;
  serviceId: string | null;
  serviceName: string | null;
  effectiveScore: number;
}

function starsFor(score: number): number {
  if (score >= 20) return 5;
  if (score >= 12) return 4;
  if (score >= 6) return 3;
  if (score >= 3) return 2;
  return 1;
}

export function InterestSection({ interests }: { interests: Interest[] }) {
  const { translateMessage: tr } = useI18n();
  if (interests.length === 0) {
    return <p className="text-sm text-ink-600">{tr('Nothing yet. This fills in as you look at services.')}</p>;
  }

  return (
    <ul className="divide-y divide-ink-200">
      {interests.map((i, idx) => {
        const level = starsFor(i.effectiveScore);
        return (
          <li key={`${i.categoryId ?? ''}-${i.serviceId ?? idx}`} className="flex min-h-12 items-center justify-between gap-4 py-2">
            <span className="text-md font-medium text-ink-950">{i.serviceName ?? i.categoryName}</span>
            <span className="flex shrink-0 gap-1" role="img" aria-label={`${tr('Interest')}: ${level}/5`}>
              {[1, 2, 3, 4, 5].map((step) => (
                <span key={step} className={`h-2 w-4 rounded-sm ${step <= level ? 'bg-brand-700' : 'bg-ink-200'}`} />
              ))}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
