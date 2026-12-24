'use client';

import { AssistantChat } from '@/components/customer-assist/customer-assist-widget';
import { useI18n } from '@/components/locale-provider';
import { SUPPORT_EMAIL, SUPPORT_PHONE } from '@/lib/seo';

export default function HelpPage() {
  const { translateMessage: tr } = useI18n();
  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-5 sm:px-6">
      <h1 className="page-title">{tr('Help')}</h1>
      <p className="mb-4 mt-1 text-sm text-ink-600">
        {tr('Ask a question below, or contact us:')}{' '}
        <a href={`mailto:${SUPPORT_EMAIL}`} className="text-link">{SUPPORT_EMAIL}</a>
        {SUPPORT_PHONE && (
          <>
            {' · '}
            <a href={`tel:${SUPPORT_PHONE.replace(/\s+/g, '')}`} className="text-link">{SUPPORT_PHONE}</a>
          </>
        )}
      </p>
      <AssistantChat />
    </main>
  );
}
