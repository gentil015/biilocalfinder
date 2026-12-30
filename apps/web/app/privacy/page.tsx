'use client';

import Link from '@/components/link';
import { LegalPage, type LegalTexts } from '@/components/legal-page';
import { useI18n } from '@/components/locale-provider';
import english from '@/lib/privacy/en';

const TEXTS: LegalTexts = {
  rw: () => import('@/lib/privacy/rw'),
  fr: () => import('@/lib/privacy/fr'),
  sw: () => import('@/lib/privacy/sw'),
  es: () => import('@/lib/privacy/es'),
};

export default function PrivacyPage() {
  const { t } = useI18n();
  return (
    <LegalPage english={english} texts={TEXTS}>
      <Link href="/terms" className="btn-link">{t('footer.terms')}</Link>
    </LegalPage>
  );
}
