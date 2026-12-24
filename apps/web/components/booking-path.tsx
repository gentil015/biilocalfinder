'use client';

import { useI18n } from '@/components/locale-provider';

/**
 * What happens after "request": a request is not a booking, and the platform
 * never takes the payment. Said before anyone fills in a form.
 */
export function BookingPath({ className = '' }: { className?: string }) {
  const { t } = useI18n();
  const steps = [
    { title: t('bookingPath.request.title'), body: t('bookingPath.request.body') },
    { title: t('bookingPath.quote.title'), body: t('bookingPath.quote.body') },
    { title: t('bookingPath.book.title'), body: t('bookingPath.book.body') },
  ];
  return (
    <section aria-label={t('bookingPath.eyebrow')} className={className}>
      <h2 className="section-title">{t('bookingPath.eyebrow')}</h2>
      <ol className="mt-4 space-y-4">
        {steps.map((step, index) => (
          <li key={step.title} className="flex gap-3.5">
            <span className="tabular flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-brand-100 text-sm font-semibold text-brand-800" aria-hidden="true">
              {index + 1}
            </span>
            <div>
              <p className="font-semibold text-ink-950">{step.title}</p>
              <p className="text-md text-ink-700">{step.body}</p>
            </div>
          </li>
        ))}
      </ol>
      <p className="mt-4 text-md text-ink-700">{t('bookingPath.pay')}</p>
    </section>
  );
}
