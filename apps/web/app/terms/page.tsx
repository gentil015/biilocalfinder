'use client';

import Link from '@/components/link';
import { LegalPage, type LegalTexts } from '@/components/legal-page';
import { useI18n } from '@/components/locale-provider';
import { CURRENT_TERMS_VERSION } from '@/lib/legal';
import english from '@/lib/terms/en';

const TEXTS: LegalTexts = {
  rw: () => import('@/lib/terms/rw'),
  fr: () => import('@/lib/terms/fr'),
  sw: () => import('@/lib/terms/sw'),
  es: () => import('@/lib/terms/es'),
};

export default function TermsPage() {
  const { translateMessage: tr } = useI18n();
  return (
    <LegalPage english={english} texts={TEXTS} version={CURRENT_TERMS_VERSION}>
      <Link href="/privacy" className="btn-link">{tr('Privacy Policy')}</Link>
    </LegalPage>
  );
}
