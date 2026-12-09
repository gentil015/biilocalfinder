'use client';

import {
  BadgeCheck,
  MapPin,
  MessageCircle,
  Quote,
  ShieldCheck,
  Sparkles,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import { BrandMark } from '@/components/brand-mark';
import { BackButton, useCanGoBack } from '@/components/back-button';
import { useI18n } from '@/components/locale-provider';
import { ThemeToggle } from '@/components/theme-toggle';
import type { MessageKey } from '@/lib/locales';

type AuthPoint = { icon: LucideIcon; titleKey: MessageKey; bodyKey: MessageKey };

type AuthMode = 'login' | 'register' | 'forgot' | 'reset';

/**
 * Premium split authentication shell shared by login/register/forgot/reset.
 *
 * Desktop: immersive brand story on the left, focused form on the right.
 * Mobile: compact branded hero above the form (no shrunken desktop split).
 */
export function AuthShell({
  mode = 'login',
  eyebrow,
  heading,
  description,
  asideFooter,
  points,
  footer,
  children,
}: {
  mode?: AuthMode;
  eyebrow: string;
  heading: string;
  description?: string;
  asideFooter: string;
  points: AuthPoint[];
  footer: React.ReactNode;
  children: React.ReactNode;
}) {
  const { t } = useI18n();
  const canGoBack = useCanGoBack();

  const trustStats = [
    { icon: ShieldCheck, label: t('auth.trustSecure') },
    { icon: BadgeCheck, label: t('auth.trustVerified') },
    { icon: MapPin, label: t('auth.trustLocal') },
  ];

  return (
    <main className="relative min-h-dvh overflow-x-hidden bg-[#0b1712] text-white lg:grid lg:h-dvh lg:grid-cols-[1.05fr_0.95fr] lg:overflow-hidden">
      {/* Ambient background */}
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_70%_55%_at_15%_10%,rgba(34,197,94,0.22),transparent_60%),radial-gradient(ellipse_55%_45%_at_85%_15%,rgba(16,185,129,0.16),transparent_55%),radial-gradient(ellipse_60%_60%_at_70%_85%,rgba(201,150,63,0.12),transparent_55%)]" />
        <div className="absolute inset-0 opacity-[0.18] [background-image:linear-gradient(rgba(255,255,255,0.06)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.06)_1px,transparent_1px)] [background-size:72px_72px]" />
        <div className="auth-orb absolute -left-24 top-16 h-80 w-80 rounded-full bg-brand-500/20 blur-3xl" />
        <div className="auth-orb auth-orb-delay absolute right-[10%] top-[18%] h-64 w-64 rounded-full bg-emerald-400/10 blur-3xl" />
        <div className="absolute bottom-[-8%] left-[35%] h-72 w-72 rounded-full bg-[#c9963f]/10 blur-3xl" />
      </div>

      {/* LEFT / TOP: brand experience (desktop). On mobile we keep a compact header and show the form first. */}
      <section className="relative flex flex-col border-white/10 px-5 pb-3 pt-[max(0.875rem,env(safe-area-inset-top))] sm:px-8 lg:h-full lg:overflow-y-auto lg:border-r lg:px-10 lg:pb-8 lg:pt-8 xl:px-14">
        <div className="relative z-10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            {canGoBack ? <BackButton variant="icon" label="Back" fallbackHref="/" className="text-white/80 hover:bg-white/10 hover:text-white lg:hidden" /> : null}
            <BrandMark inverted />
          </div>
          <div className="flex items-center gap-2 lg:hidden">
            <ThemeToggle className="border-white/15 bg-white/5 text-white hover:bg-white/10 hover:text-white" />
          </div>
        </div>

        <div className="relative z-10 mx-auto hidden w-full max-w-xl flex-1 flex-col justify-center py-8 lg:mx-0 lg:flex lg:max-w-lg lg:py-8">
          <p className="inline-flex w-fit items-center gap-2 rounded-full border border-white/12 bg-white/[0.06] px-3.5 py-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-emerald-200/90 shadow-[0_0_0_1px_rgba(255,255,255,0.02)] backdrop-blur-sm">
            <Sparkles className="h-3.5 w-3.5 text-[#e7c98a]" aria-hidden="true" />
            {eyebrow}
          </p>

          <h1 className="mt-5 font-display text-[2rem] font-extrabold leading-[1.08] tracking-[-0.03em] text-white sm:text-[2.5rem] lg:text-[3rem] xl:text-[3.45rem]">
            <span className="bg-gradient-to-br from-white via-white to-emerald-100/70 bg-clip-text text-transparent">
              {heading}
            </span>
          </h1>

          <p className="mt-4 max-w-lg text-[15px] leading-7 text-white/72 sm:text-base">
            {description || t('auth.heroDescription')}
          </p>

          {/* Visual composition */}
          <div className="relative mt-7 hidden lg:mt-8 xl:block">
            <div className="relative overflow-hidden rounded-[28px] border border-white/10 bg-white/[0.045] p-5 shadow-[0_24px_80px_-24px_rgba(0,0,0,0.55)] backdrop-blur-md">
              <div className="pointer-events-none absolute -right-10 -top-10 h-40 w-40 rounded-full bg-emerald-400/15 blur-2xl" />
              <div className="pointer-events-none absolute -bottom-8 left-10 h-32 w-32 rounded-full bg-[#c9963f]/15 blur-2xl" />
              <div className="relative grid gap-4 sm:grid-cols-[1.1fr_0.9fr]">
                <div className="space-y-3">
                  <div className="flex items-center justify-between rounded-2xl border border-white/10 bg-[#11261d]/80 px-4 py-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-400/15 text-emerald-200 ring-1 ring-white/10">
                        <MapPin className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <div>
                        <p className="text-sm font-semibold text-white">{t('auth.visualNearby')}</p>
                        <p className="text-xs text-white/55">{t('auth.visualNearbySub')}</p>
                      </div>
                    </div>
                    <span className="rounded-full bg-emerald-400/15 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-emerald-200 ring-1 ring-emerald-300/20">
                      {t('auth.visualLive')}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
                      <div className="flex items-center gap-2 text-[#e7c98a]">
                        <BadgeCheck className="h-4 w-4" aria-hidden="true" />
                        <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/60">{t('auth.visualVerifiedLabel')}</span>
                      </div>
                      <p className="mt-3 text-lg font-bold text-white">{t('auth.visualVerifiedValue')}</p>
                      <p className="mt-1 text-xs leading-relaxed text-white/55">{t('auth.visualVerifiedSub')}</p>
                    </div>
                    <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4">
                      <div className="flex items-center gap-2 text-emerald-200">
                        <MessageCircle className="h-4 w-4" aria-hidden="true" />
                        <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-white/60">{t('auth.visualConnectLabel')}</span>
                      </div>
                      <p className="mt-3 text-lg font-bold text-white">{t('auth.visualConnectValue')}</p>
                      <p className="mt-1 text-xs leading-relaxed text-white/55">{t('auth.visualConnectSub')}</p>
                    </div>
                  </div>
                </div>

                <div className="relative min-h-[180px] overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-b from-emerald-900/30 to-[#0b1712]/40 p-4">
                  <div className="absolute inset-0 opacity-40 [background-image:radial-gradient(circle_at_1px_1px,rgba(255,255,255,0.35)_1px,transparent_0)] [background-size:18px_18px]" />
                  <svg viewBox="0 0 260 220" className="relative h-full w-full" aria-hidden="true">
                    <defs>
                      <linearGradient id="authLine" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#86DCAC" stopOpacity="0.9" />
                        <stop offset="100%" stopColor="#C9963F" stopOpacity="0.8" />
                      </linearGradient>
                    </defs>
                    <path d="M40 150 C70 120, 95 130, 125 95 S185 45, 220 58" fill="none" stroke="url(#authLine)" strokeWidth="2.5" strokeLinecap="round" />
                    <path d="M55 165 L125 95 L190 150" fill="none" stroke="rgba(255,255,255,0.18)" strokeWidth="1.5" strokeDasharray="5 5" />
                    {[
                      { cx: 40, cy: 150, c: '#86DCAC' },
                      { cx: 125, cy: 95, c: '#E7C98A' },
                      { cx: 220, cy: 58, c: '#86DCAC' },
                      { cx: 190, cy: 150, c: '#A7F3D0' },
                      { cx: 55, cy: 165, c: '#A7F3D0' },
                    ].map((n, i) => (
                      <g key={i}>
                        <circle cx={n.cx} cy={n.cy} r="10" fill={n.c} fillOpacity="0.12" />
                        <circle cx={n.cx} cy={n.cy} r="4.5" fill={n.c} />
                        <circle cx={n.cx} cy={n.cy} r="2" fill="#0B1712" />
                      </g>
                    ))}
                    <g transform="translate(107 58)">
                      <path d="M18 48s18-13.8 18-28A18 18 0 1 0 0 20c0 14.2 18 28 18 28Z" fill="#0F3D2E" />
                      <circle cx="18" cy="20" r="7" fill="#ECFDF5" />
                      <circle cx="18" cy="20" r="3" fill="#0F3D2E" />
                    </g>
                  </svg>
                  <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between rounded-xl border border-white/10 bg-[#0b1712]/70 px-3 py-2 backdrop-blur-sm">
                    <span className="text-[11px] font-medium text-white/70">{t('auth.visualMapCaption')}</span>
                    <span className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-200">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-300 shadow-[0_0_0_4px_rgba(134,239,172,0.12)]" />
                      {t('auth.visualTrusted')}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Value points */}
          <ul className="mt-7 grid gap-3 sm:grid-cols-3 lg:grid-cols-1 lg:mt-8">
            {points.map(({ icon: Icon, titleKey, bodyKey }) => (
              <li key={titleKey} className="flex gap-3.5 rounded-2xl border border-white/[0.08] bg-white/[0.03] p-3.5 backdrop-blur-sm transition duration-300 hover:border-white/15 hover:bg-white/[0.05]">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400/20 to-emerald-500/5 text-emerald-200 ring-1 ring-white/10">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white">{t(titleKey)}</p>
                  <p className="mt-1 text-[12px] leading-relaxed text-white/58 lg:text-[13px]">{t(bodyKey)}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        <div className="relative z-10 mt-6 hidden flex-wrap items-center gap-x-5 gap-y-3 border-t border-white/10 pt-5 text-xs text-white/55 lg:flex">
          {trustStats.map(({ icon: Icon, label }) => (
            <span key={label} className="inline-flex items-center gap-2">
              <Icon className="h-3.5 w-3.5 text-emerald-200/80" aria-hidden="true" />
              <span>{label}</span>
            </span>
          ))}
          <span className="ml-auto hidden text-white/35 lg:inline">{asideFooter}</span>
        </div>
      </section>

      {/* RIGHT / BOTTOM: form */}
      <section className="relative flex min-h-[calc(100dvh-4.5rem)] flex-col bg-canvas px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-5 text-ink-900 sm:px-8 lg:h-full lg:min-h-0 lg:justify-center lg:overflow-y-auto lg:px-10 lg:py-8 xl:px-14">
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          <div className="absolute -top-24 right-[-5%] h-72 w-72 rounded-full bg-brand-500/10 blur-3xl" />
          <div className="absolute bottom-0 left-[-10%] h-72 w-72 rounded-full bg-[#c9963f]/10 blur-3xl" />
          <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-brand-500/20 to-transparent lg:hidden" />
        </div>

        <div className="relative mx-auto flex w-full max-w-[480px] flex-1 flex-col justify-start pt-1 sm:justify-center lg:py-2">
          <div className="mb-5 hidden items-center justify-between gap-4 lg:flex">
            <div>
              {canGoBack ? <BackButton variant="link" label="Back" fallbackHref="/" /> : <span className="block h-5" />}
            </div>
            <ThemeToggle />
          </div>

          <div className="auth-card-enter relative">
            {children}
          </div>

          <div className="mt-6 flex flex-col items-center gap-4 text-center">
            <p className="text-sm text-ink-500">{footer}</p>
            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-[11px] font-medium text-ink-400">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-brand-600" aria-hidden="true" />
                {t('auth.secureConnection')}
              </span>
              <span className="hidden h-1 w-1 rounded-full bg-ink-300 sm:inline-block" aria-hidden="true" />
              <span className="inline-flex items-center gap-1.5">
                <BadgeCheck className="h-3.5 w-3.5 text-brand-600" aria-hidden="true" />
                {t('auth.trustedPlatform')}
              </span>
            </div>
          </div>
        </div>

        <p className="relative mt-5 text-center text-[11px] text-ink-400 lg:hidden">{asideFooter}</p>
      </section>
    </main>
  );
}

export const AUTH_POINTS_CLIENT = [
  {
    icon: BadgeCheck,
    titleKey: 'auth.pointVerifiedTitle' as MessageKey,
    bodyKey: 'auth.pointVerifiedBody' as MessageKey,
  },
  {
    icon: Quote,
    titleKey: 'auth.pointCompareTitle' as MessageKey,
    bodyKey: 'auth.pointCompareBody' as MessageKey,
  },
  {
    icon: Wallet,
    titleKey: 'auth.pointPayTitle' as MessageKey,
    bodyKey: 'auth.pointPayBody' as MessageKey,
  },
];

export const AUTH_POINTS_PROVIDER = [
  {
    icon: BadgeCheck,
    titleKey: 'auth.pointNearbyTitle' as MessageKey,
    bodyKey: 'auth.pointNearbyBody' as MessageKey,
  },
  {
    icon: MessageCircle,
    titleKey: 'auth.pointPipelineTitle' as MessageKey,
    bodyKey: 'auth.pointPipelineBody' as MessageKey,
  },
  {
    icon: Quote,
    titleKey: 'auth.pointPriceTitle' as MessageKey,
    bodyKey: 'auth.pointPriceBody' as MessageKey,
  },
];
