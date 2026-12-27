'use client';

import { BadgeCheck, Building2, ShieldAlert, ShieldCheck } from 'lucide-react';
import { useI18n } from '@/components/locale-provider';

type Trust = { status: string; businessVerified?: boolean; adminVerified?: boolean };

/** Small marks beside a name, where there is no room for words. */
export function VerificationBadge({ status, businessVerified, adminVerified, size = 'sm' }: Trust & { size?: 'sm' | 'md' }) {
  const { t } = useI18n();
  if (status !== 'VERIFIED' && !adminVerified) return null;
  const box = size === 'md' ? 'h-5 w-5' : 'h-4 w-4';
  return (
    <span className="inline-flex shrink-0 items-center gap-0.5 align-middle text-success-700">
      {status === 'VERIFIED' && <BadgeCheck className={box} role="img" aria-label={t('verification.verifiedProvider')} />}
      {businessVerified && <Building2 className={box} role="img" aria-label={t('verification.businessVerified')} />}
      {/* Given by an admin, not earned with documents, so it looks different. */}
      {adminVerified && <ShieldCheck className={`${box} text-ink-600`} role="img" aria-label={t('verification.adminVerified')} />}
    </span>
  );
}

/** The same facts in words. */
export function VerificationLabel({ status, businessVerified, adminVerified, short = false }: Trust & { short?: boolean }) {
  const { t } = useI18n();
  const marks = [
    status === 'SUSPENDED' && { key: 'suspended', icon: ShieldAlert, tone: 'text-danger-700', text: t('verification.suspended') },
    status === 'VERIFIED' && { key: 'verified', icon: BadgeCheck, tone: 'text-success-700', text: t(short ? 'aiSearch.chipVerified' : 'verification.verifiedProvider') },
    status === 'VERIFIED' && businessVerified && { key: 'business', icon: Building2, tone: 'text-success-700', text: t('verification.businessVerified') },
    adminVerified && { key: 'admin', icon: ShieldCheck, tone: 'text-ink-700', text: t('verification.adminVerified') },
  ].filter((mark) => !!mark);
  if (marks.length === 0) return null;
  return (
    <span className="inline-flex flex-wrap items-center gap-x-3 gap-y-1">
      {marks.map(({ key, icon: Icon, tone, text }) => (
        <span key={key} className={`inline-flex items-center gap-1 text-sm font-semibold ${tone}`}>
          <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
          {text}
        </span>
      ))}
    </span>
  );
}
