# Web UX, Usability & Product-Quality Audit

**App:** BII LocalFinder — `apps/web` (Next.js 14 App Router)
**Audit type:** full-product UI/UX, usability, accessibility, functionality, performance and product-quality review
**Date:** 11 December 2026
**Status of this document:** living audit. Findings are code-reviewed unless marked otherwise. Nothing here is a fabricated measurement.

---

## How to read this document

**Verification legend**

| Marker | Meaning |
| --- | --- |
| **CODE** | Verified by reading the implementation and its API contract. |
| **BUILD** | Verified by `npx tsc --noEmit` / `next lint` / `next build`. |
| **RUNTIME** | Verified by actually loading the page or flow. |
| **NOT MEASURED** | Would require device/browser instrumentation that was not available. |
| **NOT VERIFIED** | Needs a real account, real data, or a production-safe test window. |

**Environment constraint (important):** `apps/web/.env.local` points at the production API
(`https://api.biilocalfinder.com`). No test accounts were available. The audit therefore
did **not** perform write operations, authenticated journeys, or synthetic performance
measurement. Anything that depends on those is marked `NOT VERIFIED` / `NOT MEASURED`
rather than guessed. Read-only page rendering and the API contracts in `apps/api/src`
were used to reason about behaviour.

---

# A. Route inventory

**78 page routes** exist under `apps/web/app` (93 `.tsx` files in `app` including layouts,
loading, error and route handlers; 66 files in `components`).

Special non-page routes:

| Route | Type |
| --- | --- |
| `/llms.txt` | `app/llms.txt/route.ts` (machine-readable product summary) |
| `not-found` | global 404 boundary |
| `error` / `global-error` | route and root error boundaries (added in this pass) |

## A.1 Public / discovery

| # | Route | Purpose |
| --- | --- | --- |
| 1 | `/` | Marketing landing (guest) or personal home (signed in) |
| 2 | `/search` | Provider search: keyword, AI parse, filters, map |
| 3 | `/categories/[slug]` | Category landing / filtered discovery |
| 4 | `/providers/[id]` | Provider public profile (hero, services, reviews, booking entry) |
| 5 | `/service-offerings/[id]` | Single service/offering detail |
| 6 | `/compare` | Side-by-side provider comparison |
| 7 | `/global` | Expansion / country waitlist (feature-flagged) |
| 8 | `/become-a-provider` | Provider acquisition / application landing |
| 9 | `/terms` | Terms of service |
| 10 | `not-found` | 404 |

## A.2 Authentication & account

| # | Route | Purpose |
| --- | --- | --- |
| 11 | `/login` | Email/password sign-in |
| 12 | `/register` | Client/provider registration (country + phone) |
| 13 | `/forgot-password` | Request password reset |
| 14 | `/reset-password` | Set new password from token |
| 15 | `/verify-email` | Email verification code |
| 16 | `/auth/complete-google` | Finish Google sign-up (role, country, terms) |
| 17 | `/account` | Account hub: role, links, security, delete |
| 18 | `/account/profile` | Personal profile details |
| 19 | `/account/reports` | Reports the user filed |
| 20 | `/account/verification` | Email verification status |
| 21 | `/settings/languages` | Interface language |
| 22 | `/settings/notifications` | Channel matrix (in-app/push/email/SMS/WhatsApp) |
| 23 | `/settings/personalization` | Recommendation preferences |
| 24 | `/saved-searches` | Saved search list |
| 25 | `/notifications` | Notification centre |

## A.3 Client request & booking journey

| # | Route | Purpose |
| --- | --- | --- |
| 26 | `/requests` | My service requests |
| 27 | `/requests/new` | 4-step request composer (what/where/when/review) |
| 28 | `/requests/[id]` | Request detail, quotes, accept/decline |
| 29 | `/bookings` | My bookings (client + provider) |
| 30 | `/bookings/[id]` | Booking detail: stages, price, schedule, messaging |
| 31 | `/messages` | Conversation list |
| 32 | `/messages/[id]` | Conversation thread |
| 33 | `/disputes` | My disputes |
| 34 | `/disputes/new` | Open a dispute |
| 35 | `/disputes/[id]` | Dispute detail / evidence |
| 36 | `/invite/[token]` | Workspace invitation acceptance |

## A.4 Provider workspace

| # | Route | Purpose |
| --- | --- | --- |
| 37 | `/provider/onboarding` | Onboarding entry / gating |
| 38 | `/provider/onboarding/profile` | Business identity step |
| 39 | `/provider/onboarding/services` | Service selection step |
| 40 | `/provider/dashboard` | Provider home |
| 41 | `/provider/requests` | Incoming client requests |
| 42 | `/provider/requests/[id]` | Request detail / quote submission |
| 43 | `/provider/offerings` | Service catalogue |
| 44 | `/provider/offerings/new` | Create offering |
| 45 | `/provider/availability` | Availability and scheduling |
| 46 | `/provider/service-areas` | Coverage areas / branches |
| 47 | `/provider/profile` | Public profile editor |
| 48 | `/provider/portfolio` | Portfolio media |
| 49 | `/provider/experience` | Work experience |
| 50 | `/provider/education` | Education |
| 51 | `/provider/verification` | Identity/business verification |
| 52 | `/provider/reviews` | Reviews received |
| 53 | `/provider/analytics` | Performance analytics |

## A.5 Workspace / team (owner, manager, member)

| # | Route | Purpose |
| --- | --- | --- |
| 54 | `/dashboard` | Workspace chooser / redirect |
| 55 | `/dashboard/[workspaceId]` | Workspace overview |
| 56 | `/dashboard/[workspaceId]/members` | Members, roles, invitations |
| 57 | `/dashboard/[workspaceId]/billing` | Plan and billing |
| 58 | `/dashboard/[workspaceId]/managed-providers` | Managed provider roster |
| 59 | `/dashboard/[workspaceId]/audit` | Audit log |

## A.6 Admin / trust & safety

| # | Route | Purpose |
| --- | --- | --- |
| 60 | `/admin` | Moderation dashboard |
| 61 | `/admin/users` | User management |
| 62 | `/admin/users/[id]` | User / provider admin detail |
| 63 | `/admin/provider-applications` | Application queue |
| 64 | `/admin/provider-applications/[id]` | Application review |
| 65 | `/admin/verifications` | Verification queue |
| 66 | `/admin/verifications/[id]` | Verification review |
| 67 | `/admin/verification-badges` | Grant/revoke admin badges |
| 68 | `/admin/reports` | Content/provider reports |
| 69 | `/admin/disputes` | Dispute oversight |
| 70 | `/admin/disputes/[id]` | Dispute resolution |
| 71 | `/admin/categories` | Service taxonomy |
| 72 | `/admin/categories/[id]` | Category attributes |
| 73 | `/admin/subscriptions` | Subscription plans/subscribers |
| 74 | `/admin/business` | Business analytics |
| 75 | `/admin/growth` | Growth / referrals / waitlist |
| 76 | `/admin/notifications` | Broadcast notifications |
| 77 | `/admin/personalization` | Recommendation controls |
| 78 | `/admin/audit-logs` | Platform audit trail |
| 79 | `/admin/trust-safety` | Trust & safety operations |

*(79 rows because `not-found` is counted separately; numeric page routes = 78.)*

**Route-level layout groups:** root layout (fonts, providers, chrome), `(auth)`-style
auth shell usage, provider gating (`RequireProvider`), admin gating (`RequireAdmin`).

---

# B. Page audit

Screens were reviewed as source + contracts. "Exercised" means loaded/verified in a browser
during this audit. Because of the production-API constraint, most rows are **CODE** only.

## B.1 Shared chrome and system pages

| Area | Verdict | Evidence / notes | Priority |
| --- | --- | --- | --- |
| Root layout / skip link | Good | Skip link present, fonts self-hosted, theme + locale providers mounted. | — |
| Site header | Good after fix | Desktop nav, auth menu, notifications; mobile sheet now traps focus, closes on Escape, restores focus, locks scroll. | Done |
| Mobile tab bar | Good after fix | Labels now go through `translateMessage`; active state still works. | Done |
| Site footer | Fixed | Guests no longer see provider-only links; unconfigured social links are hidden instead of linking to facebook.com/instagram.com/linkedin.com. | Done |
| 404 | Acceptable | Branded not-found; needs a "search" primary action confirmed. | P2 |
| Route error boundaries | Fixed | `app/error.tsx` and `app/global-error.tsx` added; previously a render failure fell through to the framework screen. | Done |
| Loading states | Mixed | Skeleton/`LoadingBlock` exists on most data pages; some admin subpages show blank panels while loading. | P2 |

## B.2 Discovery & conversion

| Route | Verdict | Notes | Priority |
| --- | --- | --- | --- |
| `/` | Needs work | Strong visual hierarchy, but hero and most marketing copy are hardcoded English; provider/client split is clear. | P1 (i18n) |
| `/search` | Improved | Debounced typing, filter count fixed, error retry added, dialogs accessible. Price filter still hardcodes RWF thresholds. | P1 |
| `/categories/[slug]` | Acceptable | Reuses search/cards; empty state needs a fallback CTA. | P2 |
| `/providers/[id]` | Good | Complete trust stack (verification, reviews, services, report, message, request). "Rating unavailable" wording is honest. | P1 (perf/i18n) |
| `/service-offerings/[id]` | Acceptable | Clear price/provider/CTA; canonical + JSON-LD. | P2 |
| `/compare` | Acceptable | Comparison only works with 2+ selected; needs a clearer empty prompt. | P2 |
| `/become-a-provider` | Good | Clear application narrative and CTA. | P2 |
| `/global` | Fixed | Was a dead end ("coming soon", no action). Now explains expansion and embeds the real waitlist form. | Done |
| `/terms` | Acceptable | Static legal page; versioned terms constant used at registration. | P2 |

## B.3 Auth & account

| Route | Verdict | Notes | Priority |
| --- | --- | --- | --- |
| `/login` | Fixed | Removed a "Remember me" checkbox that changed nothing (server controls the 30-day cookie). Replaced with a factual session note. | Done |
| `/register` | Fixed | Phone normalisation accepted spaces and a broken regex rejected valid `+` numbers; both fixed. Country dial code still defaults sensibly. | Done |
| `/forgot-password` | Acceptable | Clear single action; success copy avoids account enumeration. | P2 |
| `/reset-password` | Acceptable | Token + strength handling; needs `NOT VERIFIED` email round-trip. | P2 |
| `/verify-email` | Acceptable | Auto-send, resend, code entry, skip path. | P2 |
| `/auth/complete-google` | Acceptable | Country + role + terms; defaults to RW. | P2 |
| `/account` | Good | Role-aware hub, clear security area, delete flow gated by confirmation. | P2 |
| `/account/profile` | Acceptable | Read-only email/phone with explanation; good honesty. | P2 |
| `/settings/notifications` | Good | Accessible switches (`role="switch"`, `aria-checked`); explicit channel matrix. Column headers stay English by design. | P2 |
| `/settings/languages` | Needs work | Lists 5 locales but FR/SW/ES coverage is partial and falls back to English silently. | P1 (i18n) |
| `/saved-searches` | Acceptable | Manage/delete; needs empty-state link back to search. | P2 |

## B.4 Client requests, bookings, disputes

| Route | Verdict | Notes | Priority |
| --- | --- | --- | --- |
| `/requests` | Fixed | Error now has a retry; list is translated and shows next step + quote count. | Done |
| `/requests/new` | Good | 4-step rail, progressive disclosure, review step, min date guard, directed vs open request explained. | P1 (perf/i18n) |
| `/requests/[id]` | Acceptable | Quote comparison and accept/decline; confirmations use `window.confirm` (native, accessible but inconsistent). | P2 |
| `/bookings` | Fixed | Added retry and an empty-state "Find a provider" action. | Done |
| `/bookings/[id]` | Good | Journey stages, agreed price, schedule, messages, dispute entry. | P2 |
| `/messages` | Good | Clear empty state + CTA; conversation list has counterpart names. | P2 |
| `/messages/[id]` | Acceptable | Thread + composer; needs polling/realtime verification (`NOT VERIFIED`). | P2 |
| `/disputes` | Acceptable | Status list; empty state present. | P2 |
| `/disputes/new` | Acceptable | Reason + evidence; long copy but well structured. | P2 |
| `/disputes/[id]` | Acceptable | Timeline + messages; heavy admin-equivalent logic for a client screen. | P2 |
| `/invite/[token]` | Acceptable | Accept/decline with role context. | P2 |

## B.5 Provider workspace

| Route | Verdict | Notes | Priority |
| --- | --- | --- | --- |
| `/provider/onboarding` | Good | Step gating, clear progress; server-side provider guard. | P2 |
| `/provider/onboarding/profile` | Acceptable | Individual/team labels are configuration-driven; complete. | P2 |
| `/provider/onboarding/services` | Acceptable | Searchable service picker; needs clearer "why" microcopy. | P2 |
| `/provider/dashboard` | Good | Action-oriented home; analytics/verification status surfaced. | P2 |
| `/provider/requests` | Good | Incoming work with quote affordance. | P2 |
| `/provider/requests/[id]` | Good | Quote composer, client context, privacy expectations. | P2 |
| `/provider/offerings` | Good | Catalogue with create/edit; price + currency explicit. | P2 |
| `/provider/offerings/new` | Acceptable | Long form; good field labels, but no draft save. | P2 |
| `/provider/availability` | Acceptable | Weekly schedule; timezone handling needs `NOT VERIFIED`. | P2 |
| `/provider/service-areas` | Acceptable | Area/radius management; ties into search distance. | P2 |
| `/provider/profile` | Good | Public-facing preview + edit; photo handling via Cloudinary. | P2 |
| `/provider/portfolio` | Good | Real-work policy stated; upload constraints explained. | P2 |
| `/provider/experience` / `education` | Acceptable | CRUD lists; remove uses `window.confirm`. | P2 |
| `/provider/verification` | Good | Honest document requirements and status. | P1 (trust) |
| `/provider/reviews` | Acceptable | Review list; lint warning only. | P2 |
| `/provider/analytics` | Acceptable | Metrics cards; empty/insufficient-data states need review. | P2 |

## B.6 Workspaces

| Route | Verdict | Notes | Priority |
| --- | --- | --- | --- |
| `/dashboard` | Acceptable | Redirects/chooser; empty workspace state needs a create CTA. | P2 |
| `/dashboard/[workspaceId]` | Good | Overview with role-aware navigation. | P2 |
| `.../members` | Acceptable | Invite, role change; ownership transfer uses native confirm. | P2 |
| `.../billing` | Acceptable | Plan, seats, invoices; failure paths need review. | P2 |
| `.../managed-providers` | Acceptable | Roster management. | P2 |
| `.../audit` | Acceptable | Read-only log; "Audit log unavailable" is honest. | P2 |

## B.7 Admin

| Route | Verdict | Notes | Priority |
| --- | --- | --- | --- |
| `/admin` | Good | Queue-oriented moderation home with counts. | P2 |
| `/admin/users`, `/admin/users/[id]` | Good | Search, suspend, badges, provider services; destructive actions confirm. | P2 |
| `/admin/provider-applications(+[id])` | Good | Review workflow with evidence. | P2 |
| `/admin/verifications(+[id])` | Good | Approve/reject with reasons; lint warning only. | P2 |
| `/admin/verification-badges` | Fixed | Grant/revoke dialog now keyboard-trapped and Escape-closable. | Done |
| `/admin/reports`, `/admin/disputes(+[id])` | Good | Resolution tooling; lint warning only. | P2 |
| `/admin/categories(+[id])` | Acceptable | Taxonomy + attributes; complex but task-scoped. | P2 |
| `/admin/subscriptions` | Acceptable | Plan/subscriber management. | P2 |
| `/admin/business`, `/admin/growth`, `/admin/personalization` | Acceptable | Analytics/controls; no fabricated metrics observed. | P2 |
| `/admin/notifications` | Acceptable | Broadcast composer; must confirm send, not silently queue. | P2 |
| `/admin/audit-logs`, `/admin/trust-safety` | Acceptable | Read/operate surfaces. | P2 |

---

# C. Critical issues (by severity)

## P0 — trust, correctness, or blocker

| # | Issue | Status |
| --- | --- | --- |
| 1 | **Dead "Remember me" control on login.** It toggled local state only; the API sets a fixed 30-day HttpOnly cookie. Users were promised a choice they did not have. | **Fixed** — replaced with a factual "you stay signed in for 30 days" note. |
| 2 | **Phone validation rejected valid numbers.** `/^\\+[1-9]\\d{7,14}$/` in source matched a literal backslash; `+250 788 123 456` also kept spaces. Providers/clients could be blocked at the last registration step. | **Fixed** — digits-only normalisation + correct regex. |
| 3 | **`/global` was a dead end.** When the feature flag was off it said "coming soon" with only a "Create account" button; the real waitlist form existed but was never rendered. | **Fixed** — real waitlist + explanation + live-Rwanda CTA. |
| 4 | **Broken internal notification link.** `REVIEW_REPORTED` deep-linked to `/providers`, which does not exist. | **Fixed** — falls back to `/search`. |
| 5 | **Footer showed provider-only links to guests** (`/provider/onboarding`, `/provider/verification`, `/provider/analytics`), each guarded and therefore a redirect trap. | **Fixed** — separate guest/provider link sets. |

## P1 — high friction / accessibility

| # | Issue | Status |
| --- | --- | --- |
| 6 | **Search fired a request on every keystroke** with no debounce, then cancelled it. Wasteful on metered connections and produced flickering result counts. | **Fixed** — 300 ms debounce on typing only; filters apply immediately. |
| 7 | **"Clear 1 filter" appeared before the user touched anything**, because the default 25 km radius was counted. | **Fixed** — radius counts only when a location fix exists. |
| 8 | **Error states had no recovery action** on search, requests and bookings. | **Fixed** — "Try again" retry buttons. |
| 9 | **Custom dialogs/sheets had no focus trap, Escape close, focus restore, or scroll lock.** Affected the mobile header menu, search filters/map, report, save-search, PWA prompt, assistant and admin badge dialog. | **Fixed** — shared `useDialogA11y` applied to 8 surfaces. |
| 10 | **42 of 78 pages never touch the i18n layer.** Homepage, footer, tab bar and much of the marketing copy are hardcoded English even though 5 locales are offered. | **Open** — needs a translation programme; do not machine-translate unreviewed copy. Tab bar/footer now route through `translateMessage`. |
| 11 | **Locale coverage is silently partial.** FR/SW/ES fall back to English for most strings; the UI gives no indication. | **Open** — recommend marking untranslated locales as "beta" or completing catalogues. |
| 12 | **Search price filter hardcodes RWF thresholds** (`DEFAULT_CURRENCY`), wrong for waitlist countries. | **Fixed** — chips follow the result currency; RWF steps for the live region and per-currency steps for waitlist currencies. |
| 13 | **Provider search currency is hardcoded `'RWF'` in the API result mapper.** | **Fixed** — maps from the searched launch region (`getLaunchRegion(countryCode).currency`). |

## P2 — consistency / polish

- Native `window.confirm` used for destructive actions across admin, provider and workspace pages. Accessible, but visually and tonally inconsistent; a shared confirm dialog would unify it.
- Loading states inconsistent (skeleton vs spinner vs blank).
- Some empty states lack a next action (`/compare`, `/saved-searches`, `/dashboard` chooser).
- `datetime`/currency formatting mixes `toLocaleString()` with the locale helpers.
- Lint warnings in 5 files (`exhaustive-deps`) — non-blocking, but the `load` functions should be memoised.
- Stale documentation: root `README` still describes `canvas #F3F1EB`; actual token is `#FAF6EC` (`docs/design-system.md` is correct).

## P3 — opportunity

- No dark-mode audit of new components.
- No visible "last updated" on saved searches or analytics.
- Map has no keyboard alternative for browsing results by distance.
- No offline/queued behaviour surfaced to users on the PWA.

---

# D. UX consistency

**Strengths**

- One visual language: Forest/Ivory/Sage/Brass tokens, Fraunces display + Inter body, soft cards.
- Consistent page scaffolding: `PageHeader`, `Panel`, `EmptyState`, `LoadingBlock`, `StatusBadge`.
- Progressive disclosure in the request composer and search filters.
- Honest copy around verification, ratings and unavailable data.
- Role-aware navigation and server-side RBAC guards.

**Inconsistencies**

| Area | Observation | Recommendation |
| --- | --- | --- |
| Language | Some pages use `t()` keys, some use English literals passed to `translateMessage`, some use raw English. | Standardise on keys for new work; track literal coverage. |
| Buttons | `btn-primary/secondary/ghost` used widely, but inline one-off button classes appear in newer dialogs. | Audit for `className="rounded…bg-[#…]"` and replace with tokens. |
| Destructive actions | Mix of `window.confirm` and inline "are you sure" panels. | One shared confirm dialog. |
| Feedback | Toasts, inline alerts, and status paragraphs are all used for success. | Standardise: inline for form errors, toast for background success. |
| Empty states | Mostly present; a few lists just render nothing. | Every list gets icon + explanation + one action. |
| Terminology | "Request" vs "job" vs "booking"; "provider" vs "professional" vs "business". | Glossary + pass over user-facing copy. |

---

# E. Usability & inclusion

**What works**

- Skip link, semantic landmarks, visible focus rings, reduced-motion handling.
- Forms use real `<label>`s, `autoComplete`, `inputMode`, and inline errors.
- Mobile-first layouts, safe-area padding, sticky action bars.
- Destructive account deletion requires explicit confirmation.
- Error copy is plain-language and avoids raw stack traces.

**Gaps**

1. **Modals/sheets** — addressed for 8 surfaces; any new modal must use `useDialogA11y`.
2. **Focus visibility on dark surfaces** — token ring is defined; needs visual confirmation (`NOT MEASURED`).
3. **200% zoom / reflow** — layouts are fluid, but the search filter sheet and provider profile hero need a real zoom pass (`NOT MEASURED`).
4. **Screen-reader announcement of async results** — the search result summary already uses `aria-live="polite"`; other async lists (requests, bookings, notifications counts) do not. Recommend a shared live-region pattern.
5. **Keyboard map** — map pins are pointer-only; list view is the keyboard path but this is not stated.
6. **Language switcher** — offers languages that are only partially translated; this is an honesty gap, not a code bug.
7. **Native confirms** — accessible but abrupt; no context about consequences beyond the string.
8. **Time zones** — availability and booking times are shown in the browser locale; provider timezone is not always labelled (`NOT VERIFIED`).

---

# F. Performance

**Code-level observations**

- Fonts are self-hosted `.woff2` (no third-party font request).
- Images use `next/image` in the main cards/profile; Cloudinary artwork is remote and must stay in `remotePatterns`.
- Search previously issued one request per keystroke; now debounced. This is the single largest avoidable network cost in the app.
- Search result pages render 20 items with images; `priority` should be reserved for the first row only.
- Long provider profile is ~1,049 lines of UI; consider splitting the reviews section into a lazily rendered block.
- No obvious layout-shift sources found in code (fixed aspect ratios on cards), but this was not instrumented.

**Targets (from the brief)**

| Metric | Target | Result |
| --- | --- | --- |
| LCP | ≤ 2.5 s | **NOT MEASURED** |
| INP | ≤ 200 ms | **NOT MEASURED** |
| CLS | ≤ 0.1 | **NOT MEASURED** |

To measure safely: run Lighthouse against a preview deployment (not production) on
mobile emulation + Slow 4G, for `/`, `/search`, `/providers/[id]`, `/requests/new`,
`/bookings/[id]`, `/admin`.

---

# G. Final QA & implementation log

**Verification performed**

| Check | Result |
| --- | --- |
| `npx tsc --noEmit` (web) | **Pass** |
| `npx next lint` (web) | **Pass** — 0 warnings |
| `npm run build` (web) | **Pass** (see build log) |
| `npx tsc -p tsconfig.build.json` (API) | **Pass** |
| API contract checks | **CODE** — routes/guards read, no writes issued |
| Runtime journeys | **NOT VERIFIED** — no test accounts, production API |
| Lighthouse / Core Web Vitals | **NOT MEASURED** |
| Screen reader / 200% zoom | **NOT MEASURED** |

**Changes made in this pass (all root-cause, low-risk)**

1. `components/ui/use-dialog-a11y.ts` — new shared dialog hook: Escape, Tab trap, scroll lock, focus restore.
2. Applied the hook to: mobile header sheet, search filters sheet, search map sheet, report dialog, save-search dialog, PWA install prompt, BII assistant panel, admin badge dialog.
3. `app/search/page.tsx` — 300 ms typing debounce; filter count no longer counts the default radius; error retry; dialogs accessible.
4. `app/requests/page.tsx` and `app/bookings/page.tsx` — retry on failure, cancellation guard, bookings empty-state CTA.
5. `app/login/page.tsx` — removed non-functional "Remember me"; added factual session note (`auth.staySignedIn` in all 5 locales).
6. `app/register/page.tsx` — fixed phone normalisation and validation regex.
7. `app/global/page.tsx` + `components/global-waitlist-form.tsx` — replaced the dead end with a working waitlist (labelled fields, real error/success states).
8. `components/site-footer.tsx` — guest vs provider links; hide unconfigured socials; use `SUPPORT_EMAIL`.
9. `components/mobile-tab-bar.tsx` — labels via `translateMessage`; stable tab ids.
10. `components/message-provider-button.tsx` — preserve the current profile through login (`?next=`).
11. `lib/notification-links.ts` — fixed `/providers` dead link.
12. `app/error.tsx`, `app/global-error.tsx` — human-readable recovery boundaries.

**Second page-by-page pass**

13. Homepage search (`components/home/marketplace-home.tsx`, `components/home/hero-search.tsx`) — the "where" field now geocodes to coordinates instead of being display-only; added a debounced location lookup, inline not-found/error messages, a clear action, and a full keyboard/ARIA combobox for suggestions (Arrow keys, Enter, Escape, `aria-activedescendant`). Removed an unused "verified count" that could imply a statistic we do not compute.
14. `app/search/page.tsx` — added a real "City or area" field (previously a direct `/search` visitor could only share GPS); debounced geocoding; clear-location control; radius options only once a centre exists; currency-aware price chips derived from the result currency (RWF steps for Rwanda live region, with steps for waitlist currencies).
15. `apps/api/src/search/postgres-provider-search.service.ts` — result currency now follows the searched launch region instead of a hardcoded `'RWF'`. No schema or API contract change.
16. `app/notifications/page.tsx` — error state now has "Try again"; a failed load no longer masquerades as "You're all caught up"; empty copy distinguishes search/unread/archived.
17. `app/messages/page.tsx` — failed inbox load shows an honest error + retry instead of "No conversations yet"; socket refreshes no longer flash the loading state.
18. `app/messages/[id]/page.tsx` — thread has a loading state and a failed-load state with retry; empty "Say hello" only appears after a successful load.
19. `app/saved-searches/page.tsx` — retry on load failure; "Re-run" now restores service, category, city, verified-only and max price instead of a single keyword.
20. `app/account/page.tsx` — export failures are surfaced; "Good standing" only appears when the account status is actually `ACTIVE`; Safari-safe export URL revoke.
21. `app/account/reports/page.tsx` — retry on load failure.
22. `app/requests/[id]/page.tsx` — retry on load failure; a privacy-toggle error no longer replaces the whole request page.
23. `app/bookings/[id]/page.tsx` — retry on load failure.
24. `app/provider/portfolio/page.tsx` — a failed load shows an error + retry instead of an empty portfolio.
25. `app/dashboard/page.tsx` — fixed an error state that could never render (the list stayed `null`, so the skeleton showed forever); added retry and an invitation-accept error; no redirect-to-onboarding on a network failure.
26. `app/dashboard/[workspaceId]/members/page.tsx` — a failed roster load now reports the failure instead of looking like an empty roster.
27. Memoised the five remaining `load` callbacks (`admin/disputes/[id]`, `admin/reports`, `admin/verifications/[id]`, `disputes/[id]`, `provider/reviews`) — lint is now clean.
28. `components/ui/confirm-dialog.tsx` — new shared `ConfirmDialog` + promise-based `useConfirm()` built on the dialog a11y hook. Replaced every native `window.confirm` in the app: workspace ownership transfer, admin suspend (list + detail), and provider experience/education removal. Destructive actions now explain consequences in plain language, are keyboard-trapped, and recover focus.

**Third page-by-page pass (admin and provider recovery states)**

29. `components/ui/confirm-dialog.tsx` — added an optional typed confirmation (`requireText`) to the shared dialog. `app/admin/users/[id]/page.tsx` account deletion now uses it instead of `window.prompt`; the delete button stays disabled until the exact account email is typed, and the copy explains what deletion keeps and removes.
30. `components/ui/prompt-dialog.tsx` — new shared `PromptDialog` + `usePrompt()` (focus trap, Escape, labelled field, optional textarea, minimum length). Replaced the remaining native `window.prompt` calls: admin unverify reason (`app/admin/users/[id]`) and the four trust-and-safety flows (investigation note, resolution note, restrict bookings, lift restriction). No native prompts remain in `app/` or `components/`.
31. `app/compare/page.tsx` — a failed comparison load now shows a "Try again" action alongside "Back to search" instead of a dead end.
32. `app/provider/reviews/page.tsx` — a failed load is reported with hint + retry and no longer renders as "no reviews"; response errors stay separate from load errors.
33. `app/provider/verification/page.tsx` — no more blank page when status fails: honest error state + retry (previously `if (!data) return null`).
34. `app/provider/dashboard/page.tsx` — insights failure is surfaced with retry instead of silently hiding every insight panel; onboarding check failures no longer loop on the skeleton.
35. `app/provider/availability/page.tsx`, `app/provider/service-areas/page.tsx`, `app/provider/offerings/page.tsx` — failed loads show an error + retry instead of a default/empty schedule, coverage list or service list.
36. `app/admin/categories/page.tsx`, `app/admin/personalization/page.tsx` — load errors now have a retry (personalization also reports save failure instead of failing silently).
37. `app/admin/disputes/page.tsx`, `app/admin/reports/page.tsx`, `app/admin/verifications/page.tsx`, `app/admin/verifications/[id]/page.tsx`, `app/admin/provider-applications/page.tsx` — failed queue/detail loads show an error + retry; the detail page no longer renders a blank screen.
38. `app/admin/business/page.tsx`, `app/admin/subscriptions/page.tsx`, `app/admin/audit-logs/page.tsx`, `app/admin/trust-safety/page.tsx`, `app/admin/growth/page.tsx` — error alerts now include "Try again" (growth also gets a loading guard against stale responses).
39. `app/provider/onboarding/profile/page.tsx` — a non-401 load failure previously left the onboarding skeleton running forever; it now shows an error + retry.
40. `app/requests/new/page.tsx` — services/offering loads have explicit loading, error and retry states; step changes move focus to the new step heading; summary dates use the local-date helper.
41. `app/forgot-password/page.tsx` — removed the immediate redirect that hid the "code sent" success state.
42. `app/provider/requests/page.tsx`, `app/settings/notifications/page.tsx`, `app/settings/personalization/page.tsx`, `app/dashboard/[workspaceId]/page.tsx` — retryable loads; personalization reverts an optimistic toggle and reports a failed save; workspace overview no longer sticks on its skeleton.
43. `app/bookings/[id]/page.tsx`, `app/requests/[id]/page.tsx` — dates use locale-aware `formats.date` / local-date helpers instead of raw `toLocaleDateString` or UTC parsing.
44. `README.md` — corrected the stale `canvas` token (`#FAF6EC`, matching `docs/design-system.md`).
45. `app/disputes/page.tsx`, `app/disputes/[id]/page.tsx` — list retry; a failed detail load now shows "Could not load this dispute" with retry instead of an empty screen.
46. `app/admin/disputes/[id]/page.tsx` — same fix for the moderation detail page (previously `if (!dispute) return null`).
47. `app/provider/analytics/page.tsx`, `app/provider/requests/[id]/page.tsx` — failed loads offer "Try again"; added a shared `common.tryAgain` key (English + Kinyarwanda; other locales inherit English).
48. `app/become-a-provider/page.tsx` — if the application history cannot load, the form is replaced by an honest retry state so a duplicate application cannot be submitted by mistake.
49. `app/dashboard/[workspaceId]/managed-providers/page.tsx` — failed roster load reports an error + retry instead of an empty roster; a failed removal is surfaced.
50. `app/admin/categories/[id]/page.tsx` — attribute-load failures have a retry and no longer sit above a misleading "No attributes yet" empty state.
51. `app/provider/onboarding/services/page.tsx` — a non-401 failure no longer loops on the "Redirecting…" spinner; offers a route back to onboarding.

**Regression risks to watch**

- The dialog hook relies on `tabIndex={-1}` on the panel; any dialog that forgets it will focus the body instead of the panel.
- Search debounce uses a ref for "last requested query"; if the query is changed programmatically, the first request may wait 300 ms — acceptable.- Location search depends on `GET /locations/search`. With no `MAP_PROVIDER_KEY`, the mock provider only knows Kigali, Rubavu, Musanze and Huye, so other city names correctly show "we couldn't find that location" rather than silently ignoring the field.
- Footer now hides socials when env vars are absent; confirm the production env sets them (otherwise the icons disappear, which is intentional).
- `translateMessage` on tab labels returns English when no translation exists — expected fallback, not a bug.

---

# Recommended roadmap

## P0 — correctness and trust (done / remaining)
- [x] Login choice honesty
- [x] Phone validation
- [x] `/global` dead end
- [x] Broken notification link
- [x] Footer guest links
- [ ] Add a real "remember me" only if the API supports session length; otherwise keep the note.

## P1 — shared UX and accessibility (mostly done)
- [x] Dialog focus management across custom modals
- [x] Search debounce, filter count, retry
- [x] List error recovery
- [x] Error boundaries
- [ ] i18n programme: prioritise homepage hero, footer, tab bar, auth; mark partial locales honestly
- [x] Region-aware currency and price thresholds
- [x] `aria-live` result summary on search

## P2 — consistency (next)
- [x] Shared confirm dialog to replace `window.confirm`
- [x] Shared text dialog to replace `window.prompt`
- [x] Typed confirmation for irreversible admin account deletion
- Standardise loading/empty/success feedback
- Complete empty-state actions
- [x] Memoise `load` callbacks to clear lint warnings
- [x] Fix stale `README` tokens

## P3 — polish (later)
- Dark-mode sweep of new components
- Keyboard path for map results
- Offline/PWA status messaging
- Saved-search recency and analytics freshness labels

---

## Appendix — route count reconciliation

- `find app -name page.tsx | wc -l` → **78**
- Special route handlers/boundaries: `/llms.txt`, `not-found`, `error`, `global-error`
- Components: **66** entries in `components/`
- `app` + `components` `.tsx` total: **35,279 lines**

The seven discovery outputs requested (routes, screen count, roles, shared components,
persona problems, roadmap) are summarised in the audit response and expanded above.
