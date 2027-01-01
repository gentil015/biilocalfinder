'use client';

import Link from '@/components/link';
import { LegalPage, type LegalTexts } from '@/components/legal-page';
import { useI18n } from '@/components/locale-provider';
import english from '@/lib/assistants-help/en';

const TEXTS: LegalTexts = {
  rw: () => import('@/lib/assistants-help/rw'),
  fr: () => import('@/lib/assistants-help/fr'),
  sw: () => import('@/lib/assistants-help/sw'),
  es: () => import('@/lib/assistants-help/es'),
};

/** The public documentation of our connector for AI assistants. */
export default function AiAssistantsPage() {
  const { t } = useI18n();
  return (
    <LegalPage english={english} texts={TEXTS}>
      <Link href="/privacy" className="btn-link">{t('footer.privacy')}</Link>
    </LegalPage>
  );
}
