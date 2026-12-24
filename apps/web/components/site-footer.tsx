'use client';

import Link from 'next/link';
import { Facebook, Instagram, Linkedin } from 'lucide-react';
import { BrandMark } from '@/components/brand-mark';
import { useSession } from '@/components/auth-provider';
import { useI18n } from '@/components/locale-provider';
import { COMPANY_LOCATION, COMPANY_NAME, SUPPORT_EMAIL, SUPPORT_PHONE } from '@/lib/seo';

// Shown only once the organisation has actually configured the account.
const SOCIAL = [
  { href: process.env.NEXT_PUBLIC_FACEBOOK_URL, label: 'Facebook', icon: Facebook },
  { href: process.env.NEXT_PUBLIC_INSTAGRAM_URL, label: 'Instagram', icon: Instagram },
  { href: process.env.NEXT_PUBLIC_LINKEDIN_URL, label: 'LinkedIn', icon: Linkedin },
].filter((link) => Boolean(link.href));

export function SiteFooter() {
  const { isProvider } = useSession();
  const { translateMessage: tr } = useI18n();

  const links = [
    { href: '/search', label: 'Find a provider' },
    { href: '/requests/new', label: 'Ask for help' },
    isProvider
      ? { href: '/provider/dashboard', label: 'My business' }
      : { href: '/become-a-provider', label: 'Offer your services' },
    { href: '/assistant', label: 'Help' },
    { href: '/terms', label: 'Terms' },
    { href: '/terms#terms-section-12', label: 'Privacy' },
  ];

  return (
    <footer id="help" className="scroll-mt-24 border-t border-ink-200 bg-surface">
      <div className="page-shell space-y-6 py-8 text-sm text-ink-600">
        <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
          <BrandMark />
          <nav aria-label={tr('Footer')}>
            <ul className="grid grid-cols-2 gap-x-6 sm:flex sm:flex-wrap">
              {links.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="inline-block py-2 font-medium hover:text-brand-700">
                    {tr(link.label)}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>
        <div className="flex flex-col gap-3 border-t border-ink-100 pt-5 text-xs text-ink-500 md:flex-row md:items-center md:justify-between">
          <p>
            &copy; {new Date().getFullYear()} {COMPANY_NAME} · {COMPANY_LOCATION}
          </p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <a href={`mailto:${SUPPORT_EMAIL}`} className="hover:text-brand-700">
              {SUPPORT_EMAIL}
            </a>
            {SUPPORT_PHONE && (
              <a href={`tel:${SUPPORT_PHONE.replace(/\s+/g, '')}`} className="hover:text-brand-700">
                {SUPPORT_PHONE}
              </a>
            )}
            {SOCIAL.map(({ href, label, icon: Icon }) => (
              <a key={label} href={href} target="_blank" rel="noreferrer" aria-label={label} className="hover:text-brand-700">
                <Icon className="h-4 w-4" aria-hidden="true" />
              </a>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
