'use client';

import { useI18n } from '@/components/locale-provider';
import { SUPPORT_EMAIL, SUPPORT_PHONE } from '@/lib/seo';

/** A way out for someone whose work is not in our list, who could otherwise not finish. */
export function ServiceMissing() {
  const { translateMessage: tr } = useI18n();
  return (
    <div className="mt-2 text-sm text-ink-600">
      <p>{tr('Is your work not in the list? Tell us, and we will help you.')}</p>
      <p className="flex flex-wrap gap-x-5">
        <a href={`tel:${SUPPORT_PHONE.replace(/\s+/g, '')}`} className="text-link">{SUPPORT_PHONE}</a>
        <a href={`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(tr('My work is not in the list'))}`} className="text-link">{SUPPORT_EMAIL}</a>
      </p>
    </div>
  );
}
