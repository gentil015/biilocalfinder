# Mobile UX, Usability & Product-Quality Audit

**Date:** 2026-12-12
**Scope:** `apps/mobile` (Expo Router, React Native, TypeScript, TanStack Query, Zustand, Socket.IO, SecureStore).
**Status of this pass:** discovery complete; first hardening batch implemented and verified statically. Runtime/visual work remains blocked (see *Verification*).

**Relationship to other docs**

- `docs/MOBILE_UI_AUDIT.md` (2026-11-25) records the *design direction* and a system-first redesign plan. Much of its Stage B component kit (screen header, chips, sheets, toasts, skeletons, confirm dialog, tab options) is now implemented, so its findings are treated as historical input, not current truth.
- This document is the evidence record: current route inventory, verified defects, what was fixed, what remains, and how it was checked. It mirrors the structure of `docs/WEB_UX_AUDIT.md`.
- `docs/MOBILE_ARCHITECTURE.md`, `docs/MOBILE_PRD.md`, `docs/MOBILE_ROADMAP.md` remain the sources for architecture and product intent.

## How to read this document

- **Fixed** — changed in this pass and re-checked with typecheck/tests.
- **Verified** — inspected in source and confirmed already correct; not changed.
- **Open** — confirmed defect or gap, not yet fixed.
- **Recommendation** — a proposal, not a defect claim.
- **NOT MEASURED / NOT VERIFIED** — cannot be confirmed without a device, test account, or instrumentation.

## Method and constraints

- Static review of **60 route files** (53 screens + 7 layouts), **40 shared components**, and the theme/i18n/format utilities.
- TypeScript typecheck and the Jest suite were run. No device, simulator, screen reader, or network-throttling run was possible: the mobile app targets the production API (`https://api.biilocalfinder.com`), there are no test accounts, and no device automation is configured.
- No API calls, writes, auth flows, purchases, or destructive actions were executed.
- Brand colours, navigation structure, API contracts, auth behaviour, DB schema, and country/location assignments were not changed.
- Pre-existing uncommitted edits in `apps/mobile` (login redirect, profile styling, notification routing, iOS image picker, file MIME inference, `actionUrl`/`actionLabel`) were left intact and are not attributed to this audit.

## Verification summary

| Check | Command | Result |
| --- | --- | --- |
| Types | `npm run typecheck` (`tsc --noEmit`) | **Pass** (0 errors) |
| Tests | `npm test -- --runInBand` | **Pass** (6 suites, 29 tests) |
| Lint | `npm run lint` (alias of `tsc --noEmit`) | **Pass** (no separate ESLint config) |
| Currency regression | `tests/format.test.ts` | **Pass** (`RWF 12,500`) |
| Runtime flows | Device/simulator | **NOT VERIFIED** |
| Visual/zoom/keyboard | Manual | **NOT VERIFIED** |
| Screen reader basics | VoiceOver/TalkBack | **NOT VERIFIED** |
| LCP / INP / CLS | Profiling | **NOT MEASURED** |

---

# A. Route inventory

53 screens across seven layouts. Roles are the guards actually enforced in source.

## A.1 Boot, onboarding, authentication

| Route | Purpose | Role |
| --- | --- | --- |
| `app/index.tsx` | Bootstrap redirect + branded loading | Any |
| `app/(onboarding)/welcome.tsx` | First-run value proposition | Anonymous |
| `app/(auth)/login.tsx` | Sign in (supports safe `redirect` param) | Anonymous |
| `app/(auth)/register.tsx` | Create account | Anonymous |
| `app/(auth)/forgot-password.tsx` | Request reset | Anonymous |
| `app/(auth)/reset-password.tsx` | Set new password | Anonymous |
| `app/(auth)/complete-google.tsx` | Finish Google sign-in | Anonymous |
| `app/verify-email.tsx` | Email verification | Any signed-in |

## A.2 Customer discovery

| Route | Purpose |
| --- | --- |
| `app/(customer)/(tabs)/home.tsx` | Personalised home, search entry, nearby providers |
| `app/(customer)/(tabs)/explore.tsx` | Search, filters, map, list, compare selection |
| `app/service/[id].tsx` | Service category detail |
| `app/provider/[id].tsx` | Provider profile, offerings, reviews |
| `app/compare.tsx` | Side-by-side provider comparison |
| `app/favorites.tsx` | Saved providers |
| `app/saved-searches.tsx` | Saved searches |
| `app/location.tsx` | Location selection |
| `app/assistant.tsx` | Guided assistant |

## A.3 Customer requests, bookings, trust

| Route | Purpose |
| --- | --- |
| `app/(customer)/(tabs)/requests.tsx` | Requests / quotes / bookings tabs |
| `app/request/new.tsx` | Create request |
| `app/request/[id].tsx` | Request detail, quotes, negotiation |
| `app/booking/[id].tsx` | Booking detail, timeline, review |
| `app/disputes.tsx` | Dispute list |
| `app/disputes/new.tsx` | Open dispute |
| `app/disputes/[id].tsx` | Dispute thread |
| `app/reports.tsx` | Reports submitted |
| `app/reviews.tsx` | Provider review inbox (provider guard) |

## A.4 Messaging

| Route | Purpose |
| --- | --- |
| `app/messages.tsx` | Conversation list |
| `app/messages/[id].tsx` | Chat |
| `app/messages/new.tsx` | Start conversation |
| `app/(customer)/(tabs)/messages.tsx` | Customer tab re-export |
| `app/(provider)/provider/(tabs)/messages.tsx` | Provider tab re-export |

## A.5 Account, settings, cross-role

| Route | Purpose |
| --- | --- |
| `app/account.tsx` | Account details, export, delete, sign out |
| `app/notifications.tsx` | Notification centre + preferences |
| `app/settings/language.tsx` | Interface language |
| `app/settings/personalization.tsx` | Search defaults and interests |
| `app/settings/security.tsx` | Password/security |
| `app/become-provider.tsx` | Client → provider application |
| `app/workspaces.tsx` | Team workspaces |
| `app/verification.tsx` | Provider verification journey |
| `app/availability.tsx` | Weekly hours and status |

## A.6 Provider workspace

| Route | Purpose |
| --- | --- |
| `app/(provider)/provider/(tabs)/index.tsx` | Overview |
| `app/(provider)/provider/(tabs)/requests.tsx` | Incoming requests and quotes |
| `app/(provider)/provider/request/[id].tsx` | Request detail and quote editing |
| `app/(provider)/provider/(tabs)/services.tsx` | Service catalogue |
| `app/(provider)/provider/(tabs)/profile.tsx` | Business profile |
| `app/(provider)/provider/onboarding.tsx` | Provider onboarding |
| `app/(provider)/provider/portfolio.tsx` | Portfolio editor |
| `app/(provider)/provider/experience.tsx` | Experience editor |
| `app/(provider)/provider/education.tsx` | Education editor |
| `app/(provider)/provider/service-areas.tsx` | Service areas |
| `app/(provider)/provider/subscription.tsx` | Subscription status |
| `app/(provider)/provider/insights.tsx` | Analytics |

---

# B. Screen and component audit (current)

## B.1 Shared primitives — fixed in this pass

1. **Currency display is runtime-stable and test-aligned.** `formatMoney` now uses `currencyDisplay: 'code'`, normalises Intl's non-breaking spaces, and accepts a localised fallback. `RWF 12,500` is stable across JS engines.
   Files: `src/utils/format.ts`, `tests/format.test.ts`.
2. **Money/date fallbacks localised at call sites.** Request budget, request date, and compare price no longer leak English `Price on request` / `Not set`.
   Files: `app/request/[id].tsx`, `app/compare.tsx`.
3. **`ConfirmDialog` defaults localised** (`Confirm` / `Cancel`), and the dialog no longer groups its buttons into one inaccessible element.
   File: `src/components/ui/ConfirmDialog.tsx`.
4. **`BottomSheet` content is reachable.** The sheet no longer marks the whole panel `accessible` with only the title as its label; inputs and buttons are individually focusable, while the modal trap remains.
   File: `src/components/ui/BottomSheet.tsx`.
5. **`EmptyState` / `ErrorState` action buttons are reachable.** The message group is announced as one element; the retry/action button is a sibling.
   File: `src/components/ui/States.tsx`.
6. **`Toast` is dismissible by assistive tech.** The card is no longer a single accessible element hiding the close control; the message is the button label and `Dismiss` is the hint.
   File: `src/components/ui/Toast.tsx`.
7. **`Input` error hint localised** (`Error: …`) and still announced as the field hint.
   File: `src/components/ui/Input.tsx`.
8. **`SearchBar` / `SearchableChips` defaults localised** (`Search`, `No matches found`) instead of hardcoded English.
9. **`AvailabilityBadge` / `AvailabilityDetails` localised.** Status labels use `ui.available` / `ui.busy` / `ui.unavailable`; “Today: …” and the no-data line use new availability keys.
10. **Marketplace and service cards localised.** Category, offering, professional and comparison cards use `t()` for action labels, “From …”, professional counts and review counts.
11. **Availability screen localised.** Weekday short/full names, status chips, header badge and switch label come from the catalog instead of an English `DAYS` array.
12. **Sign-out is confirmed.** `account.tsx` now matches the customer/provider profiles: a destructive confirmation explains that signing out requires credentials again.
    File: `app/account.tsx`.
13. **Compare screen uses localised enums** for verification and availability, and formats experience as a localised value.
14. **Personalisation interest bars have a localised accessibility label** (`Interest strength: N of 5`).
15. **Menu row values are announced as values**, not as English hints (`Current value …` removed).

All new copy was added to all five locales (`en`, `rw`, `fr`, `sw`, `es`) in `src/i18n/messages.ts`.

## B.2 Verified already correct (no change)

- Availability hydrates saved hours before saving; the default slots are only a first-run fallback.
- Provider metrics distinguish “zero” from “unknown” rather than showing `—` for both.
- Notifications group by day and use role-aware deep links; the routing helper always returns a valid `Href`.
- Request/booking/quote cards use `useStatusLabels()` for localised statuses.
- Notification preferences mark read on open and anonymous users are redirected to login.
- Request creation and provider onboarding use Zod validation.
- Providers cannot be reassigned by client-side navigation: guards redirect to the role home.

## B.3 Open findings

### P1 — high friction / accessibility

1. **Raw enum text remains in secondary surfaces.** `humanize()` still renders English enum labels for report status/type, dispute status, subscription status, workspace role/status, verification record/document types, onboarding step, and provider attribute labels. These are visible in `reports.tsx`, `disputes*.tsx`, `workspaces.tsx`, `(provider)/profile.tsx`, `(provider)/onboarding.tsx`, `(provider)/request/[id].tsx`, `verification.tsx`, `provider/[id].tsx`, `notifications.tsx`.
   *Recommendation:* extend `src/i18n/status.ts` with report/dispute/subscription/workspace maps and replace `humanize()` screen by screen.
2. **Subscription screen formats dates with the device locale** (`toLocaleDateString()` with no locale), not the app language. This is inconsistent with every other screen.
   File: `app/(provider)/provider/subscription.tsx`.
3. **Provider attribute labels are humanised, not translated.** `provider/[id].tsx` renders `humanize(label)` for attributes.
4. **`formatDate` returns the raw input for invalid dates.** This is honest but can surface ISO strings to users; callers should treat invalid values explicitly.

### P2 — consistency and polish

5. **Hardcoded colours remain outside the token layer.** Examples: `brandDot` (`#B8893B`), home/explore surfaces (`#FFFFFF`, `#E3EDE6`), image viewer (`#000`), Google logo fills, and elevation shadow colour.
6. **No dark mode.** `ThemeProvider` is fixed to light and `setMode` is unused. This is a product decision, not a bug; do not enable it without auditing every screen.
7. **Unit strings are partly inline.** `km` is acceptable as an SI unit, but phrases such as “5 yrs” in compare were localised in this pass while other units remain inline.
8. **Some screens still use ad-hoc notice state** rather than `Notice`/`Toast` for success and error feedback (carried over from the 2026-11-25 audit; not exhaustively re-verified).

### P3 — opportunity

9. **Long-form editors** (portfolio, experience, education, onboarding) still rely on text inputs for dates and durations; guided pickers would reduce errors.
10. **Provider overview** could present the existing analytics fields as a funnel rather than isolated counters.
11. **Explore map** could show price markers and “search this area”, using data already returned by the API.
12. **Dynamic type / 200% text** has no explicit layout strategy; several fixed widths (e.g. the 88px weekday column) were kept because the localized short labels fit, but large text sizes are **NOT VERIFIED**.
13. **Offline/reconnect banner** is absent; Socket.IO reconnection is handled but not surfaced.

---

# C. Critical issues by severity

## P0 — trust, correctness, or blocker

- No P0 issues found in static review. Auth guards, role redirects, destructive-account confirmation, and typed `DELETE` confirmation are present.
- Runtime auth and payment-adjacent flows are **NOT VERIFIED** because no test accounts exist.

## P1 — high friction / accessibility

- **Fixed:** dialog, sheet, empty/error state, and toast content hidden from screen readers.
- **Fixed:** English-only shared defaults and money/date fallbacks.
- **Fixed:** unconfirmed sign-out on `account.tsx`.
- **Open:** remaining `humanize()` enum labels (B.3.1) and device-locale subscription dates (B.3.2).

## P2 — consistency / polish

- Remaining hardcoded colours, ad-hoc notices, and mixed unit phrasing (B.3.5–B.3.8).

## P3 — opportunity

- Editors, overview funnel, map callouts, dynamic type strategy, offline banner (B.3.9–B.3.13).

---

# D. UX consistency

**Consistent today**

- One shared screen header, tab bar configuration, card/elevation tokens, skeletons, empty/error states, and destructive confirmation pattern.
- Status labels for requests, quotes, bookings, and verification through `useStatusLabels()`.
- Currency always shows the ISO code; five-locale catalog is the single source of UI copy.
- Primary action per screen: create request, open chat, save profile, etc.

**Inconsistent today**

- Enum labels: some localised, some `humanize()` (English).
- Dates: most use the app locale through `formatDate`; subscription uses the device locale.
- Feedback: `Notice` and `Toast` exist, but some screens still keep a local `notice` string with a fixed tone.

**Terminology decisions**

- “Provider” / “professional” are both used in copy; keep the existing catalog wording per screen, do not mass-rename.
- Currency is `RWF 12,500` everywhere; do not reintroduce `RF`.
- Verification states are distinct from admin-granted badges and must never be merged.

---

# E. Usability and inclusion

**Principles applied in this pass**

- **Recognition over recall:** localized weekday and status labels remove the need to decode English enums.
- **Forgiveness:** sign-out now confirms; account deletion still requires the typed phrase `DELETE`.
- **Immediate feedback:** toast live region retained; dialog announces its title and message.
- **Honesty:** missing prices/dates show localised “Price on request” / “Not set”, not a fake value.
- **Minimal effort:** marketplace cards expose the action in both visible and accessible labels.

**Accessibility status**

| Area | Status |
| --- | --- |
| Accessible names on icon buttons and cards | Mostly present; `AppScreenHeader`, `Toast`, `MenuRow`, marketplace cards fixed |
| Grouped-element hiding controls | Fixed in `ConfirmDialog`, `BottomSheet`, `States`, `Toast` |
| Form errors announced | Yes, via `accessibilityHint`; no focus-first-invalid |
| Touch targets | Shared primitives use `hit.min`; some one-off controls still below 44px |
| Reduced motion | `useReducedMotion` used in dialogs, sheets, toasts, skeletons |
| Dynamic type / 200% | **NOT VERIFIED** |
| Screen reader flow | **NOT VERIFIED** on device |

**Language support**

- Five locales are shipped (`en`, `rw`, `fr`, `sw`, `es`); English is the source catalog.
- This pass added English, Kinyarwanda, French, Swahili, and Spanish for every new key. No machine translation of existing bulk copy was performed.
- Remaining localization gaps are listed in B.3.

---

# F. Performance

- Lists use `FlatList` in the main discovery/request surfaces; message and provider lists are virtualised.
- Skeletons replace several plain “Loading…” states.
- Animations are limited to opacity/elevation and respect reduced motion; Reanimated is installed but not load-bearing.
- Query caching is centralised through TanStack Query keys; no polling loops were introduced.
- **LCP / INP / CLS and bundle size are NOT MEASURED.** A device profile and production-like data are required.
- **Recommendation:** measure cold start, Explore with a large result set, chat with long history, and image-heavy provider profiles on a mid-range Android device before claiming performance targets.

---

# G. Final QA and implementation log

## Commands run in this pass

```bash
cd apps/mobile
npm run typecheck   # pass
npm test -- --runInBand   # 6 suites, 29 tests, pass
```

`npm run lint` is an alias of `tsc --noEmit` and therefore passes with typecheck.

## Implementation log

| # | Change | Files | Verification |
| --- | --- | --- | --- |
| M1 | Stable `formatMoney` (`RWF 12,500`), normalised spaces, localised fallback parameter | `src/utils/format.ts`, `tests/format.test.ts` | Unit test pass |
| M2 | Localised money/date fallbacks on request detail and compare | `app/request/[id].tsx`, `app/compare.tsx` | Typecheck |
| M3 | `ConfirmDialog` localised defaults + real alert announcement + reachable buttons | `src/components/ui/ConfirmDialog.tsx` | Typecheck |
| M4 | `BottomSheet` no longer hides content from assistive tech | `src/components/ui/BottomSheet.tsx` | Typecheck |
| M5 | `States` message groups announced separately from retry/action | `src/components/ui/States.tsx` | Typecheck |
| M6 | `Toast` close button reachable; message stays the label | `src/components/ui/Toast.tsx` | Typecheck |
| M7 | `Input` error hint localised | `src/components/ui/Input.tsx` | Typecheck |
| M8 | `SearchBar` / `SearchableChips` localized defaults | `src/components/ui/SearchBar.tsx`, `SearchableChips.tsx` | Typecheck |
| M9 | Availability badge/details localised | `src/components/ui/Badges.tsx` | Typecheck |
| M10 | Marketplace/service/comparison card labels and counts localised | `src/components/domain/{ServiceCard,QuoteCard}.tsx`, `src/components/marketplace/*`, `app/provider/[id].tsx`, `app/service/[id].tsx`, `app/(customer)/(tabs)/home.tsx`, `app/(customer)/(tabs)/explore.tsx` | Typecheck |
| M11 | Availability screen localized weekdays, status, switch label | `app/availability.tsx` | Typecheck |
| M12 | Sign-out confirmation on account | `app/account.tsx` | Typecheck |
| M13 | Compare enums + experience label localised | `app/compare.tsx` | Typecheck |
| M14 | Personalisation interest label localised | `app/settings/personalization.tsx` | Typecheck |
| M15 | Menu row value announced as value | `src/components/ui/MenuRow.tsx` | Typecheck |
| M16 | New copy added to all five locales | `src/i18n/messages.ts` | Typecheck + tests |

## What was deliberately not changed

- No API endpoint, payload, auth rule, DB model, role guard, or country/location assignment.
- No brand colour or navigation structure.
- No new dependency, asset, or animation.
- No fabricated plan, rating, review, verification, or metric.
- No production write or destructive test.

## Remaining verification checklist (requires test accounts/devices)

- [ ] Login, register, reset, verify, Google completion.
- [ ] Customer: home → explore filters/map/compare → provider profile → request → quote negotiation → booking → review.
- [ ] Customer: messages send/attach/typing/offline fallback.
- [ ] Provider: overview → services → incoming request → quote → profile tools → verification/workspaces/availability.
- [ ] Notifications, reports, disputes, saved searches, personalisation.
- [ ] TalkBack and VoiceOver on dialogs, sheets, toasts, forms, and tab bars.
- [ ] 200% text and small/large screen layouts.
- [ ] Slow network and cold start.

---

# Recommended roadmap

## P1 — finish localization and accessibility (next)

1. Replace remaining `humanize()` status/role/type labels with catalog-backed helpers (reports, disputes, workspaces, subscription, verification, onboarding).
2. Use the app locale in the subscription screen's date formatting.
3. Add focus-first-invalid and error summary to long forms.
4. Audit one-off touch targets below 44px.

## P2 — consistency

5. Replace remaining hardcoded colours with theme tokens (brand dot, explore surfaces, image viewer, Google marks, shadows).
6. Unify success/error feedback on `Notice`/`Toast`.
7. Standardise unit phrasing where it is a word rather than an SI symbol.

## P3 — product polish

8. Guided pickers for dates/durations in provider editors.
9. Provider analytics funnel and map price callouts (only with existing API data).
10. Offline/reconnect banner using existing socket state.
11. Dynamic-type strategy and visual regression pass on real devices.

---

# Non-negotiables (carried forward)

- Do not rebuild the backend or create a second app.
- Do not change API endpoints, database models, auth behaviour, or role assignments for design.
- Do not replace real data with mock content.
- Do not fabricate ratings, reviews, bookings, plans, prices, verification, or statistics.
- Do not leave nonfunctional controls.
- Do not claim a check was run when it was not; use **NOT VERIFIED / NOT MEASURED**.

## Appendix — count reconciliation

- `app/**/*.tsx`: **60** files.
- Layouts: **7** (`app/_layout.tsx`, `(auth)`, `(customer)`, `(customer)/(tabs)`, `(onboarding)`, `(provider)`, `(provider)/(tabs)`).
- Screens: **53**, of which two are re-exports (`(customer)/(tabs)/messages.tsx`, `(provider)/provider/(tabs)/messages.tsx`).
- Shared components under `src/components`: **40** `.tsx` files.
