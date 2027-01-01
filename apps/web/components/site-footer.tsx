'use client';

import Link from '@/components/link';
import { Facebook, Instagram, Linkedin } from 'lucide-react';
import { BrandMark } from '@/components/brand-mark';
import { useSession } from '@/components/auth-provider';
import { LanguageLink } from '@/components/language-link';
import { useI18n, useLocalPath } from '@/components/locale-provider';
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
  const to = useLocalPath();

  const groups = [
    {
      title: 'For clients',
      links: [
        { href: '/search', label: 'Find a provider' },
        { href: '/categories', label: 'All services' },
        { href: '/ideas', label: 'Ideas' },
        { href: '/requests/new', label: 'Post a job' },
        { href: '/promise', label: 'The BII Promise' },
        { href: '/#verification', label: 'How we check providers' },
      ],
    },
    {
      title: 'For providers',
      links: [
        isProvider
          ? { href: '/provider/dashboard', label: 'My business' }
          : { href: '/become-a-provider', label: 'Offer your services' },
        { href: '/global', label: 'Outside Rwanda' },
      ],
    },
    {
      title: 'Help and legal',
      links: [
        { href: '/assistant', label: 'Help' },
        { href: '/ai-assistants', label: 'Use it in Claude' },
        { href: '/terms', label: 'Terms' },
        { href: '/privacy', label: 'Privacy' },
      ],
    },
  ];

  return (
    <footer id="help" className="scroll-mt-24 bg-home-night text-white">
      <div className="page-shell pb-8 pt-12">
        <div className="grid gap-10 md:grid-cols-[1.4fr_2fr]">
          <div>
            <BrandMark inverted />
            <address className="mt-3 text-sm not-italic text-white/75">
              <a href={`mailto:${SUPPORT_EMAIL}`} className="flex min-h-11 items-center hover:text-white md:min-h-8">
                {SUPPORT_EMAIL}
              </a>
              {SUPPORT_PHONE && (
                <a href={`tel:${SUPPORT_PHONE.replace(/\s+/g, '')}`} className="flex min-h-11 items-center tabular hover:text-white md:min-h-8">
                  {SUPPORT_PHONE}
                </a>
              )}
            </address>
          </div>
          <nav aria-label={tr('Footer')} className="grid grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3">
            {groups.map((group) => (
              <div key={group.title}>
                <h2 className="font-sans text-sm font-semibold tracking-normal text-white">{tr(group.title)}</h2>
                <ul className="mt-1">
                  {group.links.map((link) => (
                    <li key={link.href}>
                      <Link
                        href={to(link.href)}
                        className="flex min-h-11 items-center text-md text-white/75 hover:text-white md:min-h-9"
                      >
                        {tr(link.label)}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>
        <div className="mt-10 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-white/15 pt-5 text-xs text-white/70">
          <p>
            © {new Date().getFullYear()} {COMPANY_NAME} · {COMPANY_LOCATION}
          </p>
          <LanguageLink className="inline-flex min-h-11 items-center text-md font-semibold text-white underline underline-offset-4" />
          {SOCIAL.length > 0 && (
            <div className="flex">
              {SOCIAL.map(({ href, label, icon: Icon }) => (
                <a
                  key={label}
                  href={href}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={label}
                  className="flex h-11 w-11 items-center justify-center hover:text-white"
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </a>
              ))}
            </div>
          )}
        </div>
      </div>
    </footer>
  );
}
