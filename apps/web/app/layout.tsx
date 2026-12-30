import { Analytics } from '@vercel/analytics/next';
import type { Metadata, Viewport } from 'next';
import localFont from 'next/font/local';
import { AppChrome } from '@/components/app-chrome';
import { AuthProvider } from '@/components/auth-provider';
import { FaultReporter } from '@/components/fault-reporter';
import { LocaleProvider } from '@/components/locale-provider';
import { CurrencyProvider } from '@/components/currency-provider';
import { ThemeProvider } from '@/components/theme-provider';
import {
  COMPANY_LEADER,
  COMPANY_LEADER_ROLE,
  COMPANY_NAME,
  DEFAULT_DESCRIPTION,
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
 * Bricolage Grotesque for headings, Instrument Sans for everything that is read
 * or compared. Both are open-licensed (OFL), self-hosted so a build never
 * depends on Google, and 71 KB together.
 */
const sans = localFont({
  src: './fonts/InstrumentSans-Variable.woff2',
  weight: '400 700',
  variable: '--font-sans',
  display: 'swap',
  fallback: ['system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
});

const display = localFont({
  src: './fonts/BricolageGrotesque-Variable.woff2',
  weight: '200 800',
  variable: '--font-display',
  display: 'swap',
  fallback: ['system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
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
    title: 'BII LocalFinder',
    statusBarStyle: 'default',
  },
  other: {
    'mobile-web-app-capable': 'yes',
    'business-profile-verification': 'AGIsJ8SWIQ9fDlLzr-TlPqKbj8epXg1d-l0Hu_Vguxs',
  },
  authors: [{ name: SITE_NAME, url: SITE_URL }],
  creator: SITE_NAME,
  publisher: SITE_NAME,
  category: 'Local services',
  // No canonical here: every page without its own would claim to be the home page.
  openGraph: {
    type: 'website',
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
    siteName: SITE_NAME,
    locale: 'en_RW',
  },
  twitter: {
    card: 'summary_large_image',
    title: DEFAULT_TITLE,
    description: DEFAULT_DESCRIPTION,
  },
  robots: {
    googleBot: {
      'max-image-preview': 'large',
      'max-snippet': -1,
      'max-video-preview': -1,
    },
  },
  ...(Object.keys(siteVerification).length > 0 ? { verification: siteVerification } : {}),
};

const SOCIAL_LINKS = [
  process.env.NEXT_PUBLIC_FACEBOOK_URL,
  process.env.NEXT_PUBLIC_INSTAGRAM_URL,
  process.env.NEXT_PUBLIC_LINKEDIN_URL,
].filter(Boolean);

const websiteStructuredData = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      '@id': `${SITE_URL}/#organization`,
      name: SITE_NAME,
      legalName: COMPANY_NAME,
      url: SITE_URL,
      logo: absoluteUrl('/icon-512.png'),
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
      areaServed: { '@type': 'Country', name: 'Rwanda' },
      ...(SOCIAL_LINKS.length ? { sameAs: SOCIAL_LINKS } : {}),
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
    { media: '(prefers-color-scheme: light)', color: '#FFFFFF' },
    { media: '(prefers-color-scheme: dark)', color: '#18191B' },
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
  // Browsers offer "add to home screen" once, maybe before React runs: lib/install.ts.
  addEventListener('beforeinstallprompt', function (event) {
    event.preventDefault();
    window.biiInstall = event;
    dispatchEvent(new Event('bii-install'));
  });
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
        <FaultReporter />
        <Analytics />
      </body>
    </html>
  );
}
