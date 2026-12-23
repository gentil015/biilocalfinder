import { Analytics } from '@vercel/analytics/next';
import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import { AppChrome } from '@/components/app-chrome';
import { AuthProvider } from '@/components/auth-provider';
import { LocaleProvider } from '@/components/locale-provider';
import { CurrencyProvider } from '@/components/currency-provider';
import { ThemeProvider } from '@/components/theme-provider';
import {
  COMPANY_LEADER,
  COMPANY_LEADER_ROLE,
  COMPANY_NAME,
  DEFAULT_DESCRIPTION,
  DEFAULT_KEYWORDS,
  DEFAULT_TITLE,
  SITE_NAME,
  SITE_URL,
  SUPPORT_EMAIL,
  SUPPORT_PHONE,
  absoluteUrl,
} from '@/lib/seo';
import './globals.css';
import { jsonLd } from '@/lib/json-ld';

/**
 * Two faces, two jobs.
 *
 * Inter carries every piece of text a user actually has to read — prices,
 * ratings, names, form labels — because at 12–15px across hundreds of
 * comparisons its legibility is hard to beat.
 *
 * Fraunces (serif, variable, Latin-subset, self-hosted) is reserved for
 * premium display moments: hero titles, provider names, and section headings.
 * It gives the marketplace an editorial, trustworthy feel while Inter keeps
 * the UI crisp. Kinyarwanda diacritics render under the Latin subset.
 *
 * Both are variable fonts, self-hosted rather than pulled from Google at build
 * time. `next/font/google` fetches on every build, which makes the build
 * depend on a third party being reachable and fails closed when it isn't. The
 * files are committed, so builds are reproducible and work offline.
 */
const sans = localFont({
  src: './fonts/Inter-Variable.woff2',
  weight: '100 900',
  style: 'normal',
  variable: '--font-sans',
  display: 'swap',
  fallback: ['system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
});

const display = localFont({
  src: './fonts/Fraunces-Variable.woff2',
  weight: '100 900',
  style: 'normal',
  variable: '--font-display',
  display: 'swap',
  fallback: ['Georgia', 'Times New Roman', 'serif'],
});

const siteVerification: Metadata['verification'] = {
  ...(process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION
    ? { google: process.env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION }
    : {}),
  ...(process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION
    ? { other: { 'msvalidate.01': process.env.NEXT_PUBLIC_BING_SITE_VERIFICATION } }
    : {}),
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: DEFAULT_TITLE,
    template: `%s · ${SITE_NAME}`,
  },
  description: DEFAULT_DESCRIPTION,
  applicationName: SITE_NAME,
  appleWebApp: {
    capable: true,
    title: 'BII Localfinder',
    statusBarStyle: 'default',
  },
  other: {
    'mobile-web-app-capable': 'yes',
    'business-profile-verification': 'AGIsJ8SWIQ9fDlLzr-TlPqKbj8epXg1d-l0Hu_Vguxs',
  },
  keywords: DEFAULT_KEYWORDS,
  authors: [{ name: SITE_NAME, url: SITE_URL }],
  creator: SITE_NAME,
  publisher: SITE_NAME,
  category: 'Local services',
  alternates: {
    canonical: '/',
    languages: {
      'en': '/',
      'x-default': '/',
    },
  },
  openGraph: {
    type: 'website',
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
    siteName: SITE_NAME,
    url: SITE_URL,
    locale: 'en_RW',
    alternateLocale: ['rw_RW'],
  },
  twitter: {
    card: 'summary_large_image',
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
      'max-video-preview': -1,
    },
  },
  ...(Object.keys(siteVerification).length > 0 ? { verification: siteVerification } : {}),
};

const websiteStructuredData = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      '@id': `${SITE_URL}/#organization`,
      name: SITE_NAME,
      legalName: COMPANY_NAME,
      url: SITE_URL,
      logo: absoluteUrl('/icon1.png'),
      description: DEFAULT_DESCRIPTION,
      email: SUPPORT_EMAIL,
      telephone: SUPPORT_PHONE,
      founder: {
        '@type': 'Person',
        name: COMPANY_LEADER,
        jobTitle: COMPANY_LEADER_ROLE,
      },
      address: {
        '@type': 'PostalAddress',
        addressLocality: 'Kigali',
        addressCountry: 'RW',
      },
      areaServed: [
        { '@type': 'Country', name: 'Rwanda' },
        { '@type': 'Place', name: 'Worldwide' },
      ],
      knowsLanguage: ['en', 'rw', 'fr'],
    },
    {
      '@type': 'WebSite',
      '@id': `${SITE_URL}/#website`,
      url: SITE_URL,
      name: SITE_NAME,
      description: DEFAULT_DESCRIPTION,
      publisher: { '@id': `${SITE_URL}/#organization` },
      inLanguage: ['en', 'rw'],
      potentialAction: {
        '@type': 'SearchAction',
        target: {
          '@type': 'EntryPoint',
          urlTemplate: `${SITE_URL}/search?q={search_term_string}`,
        },
        'query-input': 'required name=search_term_string',
      },
    },
  ],
};

export const viewport: Viewport = {
  // The media-pair below is the server-rendered baseline; ThemeProvider
  // appends its own unmediated tag after these once the real preference is
  // known (the browser uses the last match), so a light-theme user on a dark
  // OS still gets a light chrome. Never mutate or delete these tags from
  // client code — they are React-owned hoistables.
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#FAF8F2' },
    { media: '(prefers-color-scheme: dark)', color: '#0B1712' },
  ],
  width: 'device-width',
  initialScale: 1,
};

/**
 * Theme bootstrap — must run before first paint, before React hydrates.
 *
 * Mirrors readStoredPreference/applyTheme in components/theme-provider.tsx
 * (localStorage `bii-theme`; "system" or anything invalid → OS preference).
 * The server always renders the light default, so this script is what prevents
 * a white flash on load for dark-theme users. It is deliberately inline rather
 * than a module: a `next/script` file would load too late, and this has no
 * dependencies to keep it under a hundred bytes. Keep in sync with the
 * provider — if one changes storage keys or class names, both must.
 */
const THEME_BOOTSTRAP = `
(function () {
  try {
    var t = localStorage.getItem('bii-theme');
    var dark = t === 'dark' || (t !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);
    var root = document.documentElement;
    if (dark) root.classList.add('dark');
    root.style.colorScheme = dark ? 'dark' : 'light';
  } catch (e) {}
})();
`;

/**
 * `lang="en"` below is the server-rendered default, not a decision about the
 * user: the auth token lives in localStorage, so nothing on the server can know
 * which language the visitor signed in with. LocaleProvider corrects the
 * attribute once /users/me resolves. It is inside AuthProvider for that reason.
 */
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${sans.variable} ${display.variable}`} suppressHydrationWarning>
      <head>
        {/* suppressHydrationWarning on <html> covers the class/style this
            script writes during parsing. */}
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOTSTRAP }} />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: jsonLd(websiteStructuredData) }}
        />
      </head>
      <body className="min-h-screen bg-canvas font-sans text-ink-900 antialiased">
        <AuthProvider>
          <LocaleProvider>
            <CurrencyProvider>
              <ThemeProvider>
                <AppChrome>{children}</AppChrome>
              </ThemeProvider>
            </CurrencyProvider>
          </LocaleProvider>
        </AuthProvider>
        <Analytics />
      </body>
    </html>
  );
}
