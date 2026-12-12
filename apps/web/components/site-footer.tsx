'use client';

import Link from 'next/link';
import { BadgeCheck, Facebook, Instagram, Linkedin, Quote, Wallet, Mail, MapPin, Phone } from 'lucide-react';
import { BrandMark } from '@/components/brand-mark';
import { useSession } from '@/components/auth-provider';
import { COMPANY_LOCATION, COMPANY_NAME, SUPPORT_EMAIL, SUPPORT_PHONE } from '@/lib/seo';

const TRUST = [
  { icon: BadgeCheck, label: 'Verified providers' },
  { icon: Quote, label: 'Clear quotes' },
  { icon: Wallet, label: 'Direct payment' },
];

export function SiteFooter() {
  const { isProvider } = useSession();

  // Only render a social link when the organisation has actually configured
  // it. Falling back to facebook.com/instagram.com/linkedin.com sent people to
  // a generic homepage that has nothing to do with BII LocalFinder — a small
  // but real trust break.
  const socialLinks = [
    { href: process.env.NEXT_PUBLIC_FACEBOOK_URL, label: 'Facebook', icon: Facebook },
    { href: process.env.NEXT_PUBLIC_INSTAGRAM_URL, label: 'Instagram', icon: Instagram },
    { href: process.env.NEXT_PUBLIC_LINKEDIN_URL, label: 'LinkedIn', icon: Linkedin },
  ]
    .filter((link) => Boolean(link.href))
    .map((link) => ({ ...link, href: link.href as string }));

  return (
    <footer id="help" className="scroll-mt-24 border-t border-ink-200 bg-surface">
      <div className="page-shell grid gap-8 py-10 md:grid-cols-12 md:gap-8 md:py-14">
        <div className="md:col-span-4">
          <BrandMark />
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-ink-600">
            BII LocalFinder connects customers with trusted local service providers — live in Rwanda
            and expanding city by city. Discover, compare, contact and book with confidence.
          </p>
          <ul className="mt-4 flex flex-wrap gap-2">
            {TRUST.map(({ icon: Icon, label }) => (
              <li
                key={label}
                className="inline-flex items-center gap-1.5 rounded-full border border-ink-200 bg-canvas px-2.5 py-1 text-xs font-semibold text-ink-600"
              >
                <Icon className="h-3.5 w-3.5 text-brand-700" aria-hidden="true" />
                {label}
              </li>
            ))}
          </ul>
          <ul className="mt-5 space-y-2 text-sm">
            <li>
              <a href={`mailto:${SUPPORT_EMAIL}`} className="inline-flex items-center gap-2 text-ink-600 transition hover:text-brand-700">
                <Mail className="h-4 w-4 text-brand-700" aria-hidden="true" />
                {SUPPORT_EMAIL}
              </a>
            </li>
            {SUPPORT_PHONE && (
              <li>
                <a href={`tel:${SUPPORT_PHONE.replace(/\s+/g, '')}`} className="inline-flex items-center gap-2 text-ink-600 transition hover:text-brand-700">
                  <Phone className="h-4 w-4 text-brand-700" aria-hidden="true" />
                  {SUPPORT_PHONE}
                </a>
              </li>
            )}
            <li className="inline-flex items-center gap-2 text-ink-600">
              <MapPin className="h-4 w-4 text-brand-700" aria-hidden="true" />
              {COMPANY_LOCATION}
            </li>
          </ul>
        </div>

        <FooterColumn title="Company" links={[
          { href: '/#about', label: 'About' },
          { href: '/search', label: 'Explore Services' },
          { href: '/register?role=provider', label: 'Become a Provider' },
          { href: `mailto:${SUPPORT_EMAIL}`, label: 'Help and Support', external: true },
        ]} />

        <FooterColumn title="Customers" links={[
          { href: '/search', label: 'Find a professional' },
          { href: '/requests/new', label: 'Post a request' },
          { href: '/bookings', label: 'Bookings' },
          { href: '/messages', label: 'Messages' },
        ]} />

        <FooterColumn
          title="Providers"
          links={
            isProvider
              ? [
                  { href: '/dashboard', label: 'Provider dashboard' },
                  { href: '/provider/offerings', label: 'My services' },
                  { href: '/provider/verification', label: 'Verification' },
                  { href: '/provider/analytics', label: 'Analytics' },
                ]
              : [
                  { href: '/register?role=provider', label: 'Join as a Provider' },
                  { href: '/#how-it-works', label: 'How it works' },
                  { href: '/become-a-provider', label: 'Why sell here' },
                  { href: '/login', label: 'Provider sign in' },
                ]
          }
        />

        <div className="md:col-span-2">
          {socialLinks.length > 0 && (
            <>
              <p className="mb-4 text-[11px] font-bold uppercase tracking-[0.14em] text-ink-400">Connect</p>
              <div className="flex gap-2">
                {socialLinks.map(({ href, label, icon: Icon }) => (
                  <a
                    key={label}
                    href={href}
                    target="_blank"
                    rel="noreferrer"
                    aria-label={`${label} (opens in a new tab)`}
                    className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-ink-200 bg-canvas text-ink-600 transition hover:border-brand-300 hover:text-brand-700"
                  >
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </a>
                ))}
              </div>
            </>
          )}
          <p className="mt-5 text-xs leading-relaxed text-ink-500">
            A product of {COMPANY_NAME}. Built for trust, convenience, quality and innovation.
          </p>
        </div>
      </div>

      <div className="border-t border-ink-100">
        <div className="page-shell flex flex-col items-start justify-between gap-3 py-5 text-xs text-ink-500 sm:flex-row sm:items-center">
          <span>&copy; {new Date().getFullYear()} BII LocalFinder. All rights reserved.</span>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <Link href="/terms" className="font-semibold hover:text-brand-700">Terms and Conditions</Link>
            <Link href="/terms#terms-section-12" className="font-semibold hover:text-brand-700">Privacy Policy</Link>
            <a href={`mailto:${SUPPORT_EMAIL}`} className="font-semibold hover:text-brand-700">Contact</a>
          </div>
        </div>
      </div>
    </footer>
  );
}

function FooterColumn({
  title,
  links,
}: {
  title: string;
  links: Array<{ href: string; label: string; external?: boolean }>;
}) {
  return (
    <nav aria-label={title} className="md:col-span-2">
      <p className="mb-4 text-[11px] font-bold uppercase tracking-[0.14em] text-ink-400">{title}</p>
      <ul className="space-y-3 text-sm">
        {links.map((link) => (
          <li key={`${link.href}-${link.label}`}>
            {link.external ? (
              <a href={link.href} className="text-ink-600 transition hover:text-brand-700">{link.label}</a>
            ) : (
              <Link href={link.href} className="text-ink-600 transition hover:text-brand-700">{link.label}</Link>
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
}
