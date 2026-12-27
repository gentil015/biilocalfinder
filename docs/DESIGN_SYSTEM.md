# BII LocalFinder web design system

"Trusted local craft": calm, precise, and clearly from Rwanda. This replaces `docs/design-system.md`,
which describes the retired green-and-ivory style. It covers `apps/web`; the mobile app has its own section at the end.

Source of truth: `apps/web/tailwind.config.ts`, `apps/web/app/globals.css`, `apps/web/components/ui`.

## Colour

| Token | Light | Use |
| --- | --- | --- |
| `ink-*` | #10243E at 950 | Text and lines. Body text is `ink-700`, help text `ink-600`, never lighter than `ink-500` |
| `brand-*` | #0F5C4D at 700 | The main action, links, "verified", selected |
| `sun` | #F2A922 | Rare accent: the main action on dark, and "you are here" in a timeline. Always with ink text |
| `canvas` / `surface` | #F6F8F7 / white | Page / anything on it |
| `home-night` / `home-forest` | dark ink | Dark areas; stay dark in dark mode |
| `success` `warning` `danger` `info` | | State only, never decoration, never without words |

Solid `brand-700` turns light in dark mode, so pair `text-white` with `dark:text-home-night` or use `btn-primary`.

## Type

Bricolage Grotesque for headings (`font-display`), Instrument Sans for the rest. Both are self-hosted.

`text-display` hero only · `page-title` one per page · `section-title` · `card-title` · `body-text` · `meta-text`.
The smallest size is 12px (`text-2xs`); inputs are 16px so phones do not zoom. Prices, counts and dates use `tabular`.

## Shape

- Corners: 6px tags, 8px controls, 12px surfaces, 16px sheets. No pills.
- A line separates; a shadow only means "floating above the page".
- Lists that belong together share one `surface-card` with `divide-y divide-ink-200`, not a grid of boxes.
- Widths: `page-shell` (public), `page-narrow` (reading and forms), `page-workspace` (provider and admin).

## The imigongo pattern

`.imigongo` (field) and `.imigongo-band` (strip) are original SVG masks coloured by `text-*`.
Allowed places: landing hero, login side panel, page-not-found, empty states, verified-provider details, footer strip. Nowhere else.

## The landing hero

The one place with a drawn scene: sunrise over the hills (`components/home/hills.tsx`), the Ask AI box in the
middle, and real providers as map pins (`components/home/hero.tsx`). The pins that do the job in the box turn
`sun`. It stays dark in both themes. Pins and the sun move once when the page opens, then rest. Only real
providers may stand on the hills; with none, the scene stands alone.

## Components

| Need | Use |
| --- | --- |
| Page heading | `PageHeader` |
| Loading, empty, failed | `LoadingBlock` / `Skeleton`, `EmptyState`, `ErrorState` |
| Anything opening over a page | `Sheet` (from the bottom on phones) |
| Are you sure? | `useConfirm`, `usePrompt` |
| Records in rows | `DataTable`: compact rows on a computer, labelled blocks on a phone; includes loading, empty and failed |
| Person or business | `Avatar` |
| State of a record | `StatusBadge` |
| Provider in a list | `ProviderCard` |
| Where a job stands | `RequestJourney`: what is happening, what to do next, then the steps |
| Login forms | `AuthShell`, `PasswordField`, `FormError`, `SubmitButton`, `RoleChoice` |

Icons: `lucide-react` only, 16px in text and 20px in buttons. No emoji.

## Portfolios

A portfolio looks like its trade. `apps/api/src/portfolio/portfolio-styles.ts` decides the style and the
questions for each category; the website (`components/portfolio-gallery.tsx`) and the app draw it.

| Style | Trades | Clients see |
| --- | --- | --- |
| `BEFORE_AFTER` | cleaning, painting, new home services | a slider over the same place |
| `REPAIR` | plumbing, electrical | the problem, then the result |
| `ALBUM` | photography | photos in their own shape |
| `EVENT` | event planning, decoration, new event services | a cover with the facts of the day |
| `MENU` | catering | dishes with their names |
| `SHOW` | DJ | music styles and a button to listen |
| `PHOTOS` | everything else | a large photo and a strip |

- The provider gives photos first, then taps answers. Only a photo is required (or a link for the styles
  that take one), so it works with the 3 photos of the Free plan.
- Older work without a service takes the style of the provider's trade when they work in one category only.
- A new category follows its group. To give it its own questions, add a line in `portfolio-styles.ts` and
  the texts in `apps/web/lib/portfolio.ts` and the mobile `work.*` messages.
- Links are accepted only from the music and video sites listed in `portfolio-styles.ts`.

## Rules

- Touch targets are 44px. `btn-sm` (36px) is for dense tables on a computer.
- One primary button per view. It says what happens: "Send offer", not "Submit".
- Focus is always visible; do not remove the ring.
- Motion is 150 to 220ms and only explains a change. `prefers-reduced-motion` turns it off.
- Every text goes through `translateMessage` or `t`, with rows for fr, rw, sw and es.
- Money goes through `useCurrency().formatMoney`; visitors see RWF. The platform never handles the client's payment, so never write as if it does.
- Never show a number, review or partner that is not in the database.

## Mobile app (`apps/mobile`)

The app has its own newer look: a clean shop window. (The web still has the
green look above until it is redesigned too.)

- **Colours.** White page, light grey cards (`surface`), near-black for actions
  and chosen things (`primary`, `night`), mustard (`gold`) as a small accent.
  Green, red and blue only carry a meaning: success, danger, information.
- **Pictures are the signature.** Every trade has its own 3D picture in
  `assets/trades`, and there are four room scenes in `assets/rooms` for banners
  and the first pages. We made them ourselves, so there is no licence to
  respect. Always take a trade's picture from `tradeFor()` in
  `src/theme/trades.ts`, or show a `TradeTile` or `TradePicture`. A trade
  without a picture shows its icon. A new picture is a transparent WebP of
  420 × 420, under 25 KB, with the object in the middle and a soft shadow.
- **Page top.** `PageHero` carries round buttons, a big title and numbers. With
  `picture` it opens with a rounded tile, as on a provider's page. Pages opened
  from a menu use `AppScreenHeader`.
- **Banners.** `PhotoBanners` slide sideways with dots. White words stand on
  the dark left side of the photo.
- **Letters.** Bricolage Grotesque for titles, Instrument Sans for the rest.
  Use the `Text` and `TextInput` from `components/ui/Typography`. On phones the
  font file carries the weight: with `fontWeight` 700 beside a font file,
  Android shows its own system letters instead. Those wrappers prevent it, but
  other components (such as `Link`) must use a `typography` style unchanged.
- **Shapes.** Cards are grey without a shadow; `elevated` cards are white with a
  thin line, for forms. Buttons, chips and the search bar are pills. Icon
  buttons are white circles with a thin line, or black for the main one. `white`
  buttons are for photos only.
- **Movement.** `Press` for touch and `Rise` for entering. Both stay still when
  the phone asks for less movement.
- **Tabs.** `TabDock` floats over the page as a white bar with a black pill on
  the open tab. Search stands beside it as its own round button. `Screen` leaves
  room under the last item by itself.
