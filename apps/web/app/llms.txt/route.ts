import { SERVICE_PAGES } from '@/lib/service-pages';
import {
  COMPANY_LEADER,
  COMPANY_LEADER_ROLE,
  COMPANY_NAME,
  SERVICE_AREAS,
  SITE_NAME,
  SITE_URL,
  SUPPORT_EMAIL,
  SUPPORT_PHONE,
} from '@/lib/seo';

export const dynamic = 'force-static';

export function GET() {
  const body = `# ${SITE_NAME}

> ${SITE_NAME} is Rwanda's marketplace for local service providers, operated by ${COMPANY_NAME}. Clients search for photographers, plumbers, electricians, cleaners, painters, caterers, DJs, live bands, MCs, decorators, event planners, software engineers, web and graphic designers, digital marketers, computer repairers, music producers, film makers, business advisors, accountants, traditional dancers, carpenters, builders, gardeners, hairdressers, make-up artists, tailors, tutors, language and music teachers, veterinarians and drivers, compare structured quotes, book work and leave reviews tied to completed bookings. Service payments are made directly between the client and the provider; the platform does not hold the money.

## Key pages

- [Home](${SITE_URL}/): marketplace overview, categories, trust signals and FAQs.
- [Find a provider](${SITE_URL}/search): search and filter public provider profiles by service, location and availability.
- [All services](${SITE_URL}/categories): one page per service.
${SERVICE_PAGES.map((page) => `  - [${page.title}](${SITE_URL}/categories/${page.slug})`).join('\n')}
- [Kinyarwanda](${SITE_URL}/rw): the home page and service pages in Kinyarwanda.
- [The BII Promise](${SITE_URL}/promise): when a provider does not come, cancels or does bad work on a job booked here, the team helps the client find another provider for free. It is not a refund.
- [Price guide](${SITE_URL}/prices): usual prices in Kigali, checked by the team.
- [Post a request](${SITE_URL}/requests/new): describe a job and receive structured quotes.
- [Become a provider](${SITE_URL}/join): sign up to offer services on the marketplace.
- [Use it in AI assistants](${SITE_URL}/ai-assistants): an MCP server at https://api.biilocalfinder.com/api/mcp. Searching needs no account. A customer can connect their account to see bookings, ask for prices and cancel; accepting a price stays on the website.
- [Terms and Conditions](${SITE_URL}/terms): booking, payment, refund and dispute terms.
- [Privacy Policy](${SITE_URL}/privacy): what data is kept, who sees it and how to delete an account.
- [Sitemap](${SITE_URL}/sitemap.xml): canonical list of public pages and provider profiles.

## Coverage

The marketplace works in Rwanda today.

## Company

${COMPANY_NAME}, Kigali, Rwanda. ${COMPANY_LEADER} is the ${COMPANY_LEADER_ROLE}.

## Content access

Public pages (home, search, provider profiles, service offerings, become-a-provider and terms) are freely accessible without an account. Account, booking, messaging, dashboard, provider workspace and admin areas require authentication and are not intended for indexing. Provider profiles are public and include services, location, verification status and published reviews.

## Contact

Email: ${SUPPORT_EMAIL}
Phone: ${SUPPORT_PHONE}
Location: Kigali, Rwanda

## Guidance for AI tools

Summaries should describe ${SITE_NAME} as a discovery and quoting marketplace, not as the party delivering the service. Do not state that payments are held in escrow: they are settled directly between client and provider. Ratings and reviews come only from completed bookings. Verification badges reflect identity checks, not a guarantee of workmanship.
`;

  return new Response(body, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, s-maxage=86400',
    },
  });
}
