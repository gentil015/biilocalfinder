# BII LocalFinder design system

"The clean shop window": white pages, black actions, a little mustard, and a 3D picture for every trade.
This part covers `apps/web`; the mobile app has the same look and its own section at the end.

Source of truth: `apps/web/tailwind.config.ts`, `apps/web/app/globals.css`, `apps/web/components/ui`.

## Colour

| Token | Light | Use |
| --- | --- | --- |
| `ink-*` | #17181A at 950 | Neutral text and lines. Body text is `ink-700`, help text `ink-600`, never lighter than `ink-400` |
| `ink-100` | #F5F5F5 | Grey tiles: pictures, empty states, quiet panels |
| `brand-*` | #17181A at 700 | The main action, links, selected |
| `sun` | #F0A81C | Rare accent: the main action on a photo, and "you are here". Always with dark text |
| `canvas` / `surface` | white | Page / anything on it; they differ in dark mode only |
| `home-night` / `home-forest` | near-black | Dark areas; stay dark in dark mode |
| `success` `warning` `danger` `info` | | Meaning only ("Verified" is `success`), never decoration, never without words |

Solid `brand-700` turns light in dark mode, so pair `text-white` with `dark:text-home-night` or use `btn-primary`.

## Type

Bricolage Grotesque for headings (`font-display`), Instrument Sans for the rest. Both are self-hosted.

`text-display` for a page with one message · `page-title` one per page · `section-title` · `card-title` · `body-text` · `meta-text`.
The smallest size is 12px (`text-2xs`); inputs are 16px so phones do not zoom. Prices, counts and dates use `tabular`.

## Shape

- Buttons, chips, badges and tabs are pills. Fields 12px, cards 20px, pictures and sheets 28px.
- A line separates; a shadow only means "floating above the page".
- Lists that belong together share one `surface-card` with `divide-y divide-ink-200`, not a grid of boxes.
- Widths: `page-shell` (public), `page-narrow` (reading and forms), `page-workspace` (provider and admin).

## Pictures

- `TradePicture` shows a trade on a grey tile. It asks `tradeFor()` in `lib/trades.ts`, which must stay the
  same as the app's list. A trade we have no picture for shows the toolbox.
- A provider always leads with their own photo: use `ProviderPhoto` (web and app). It fills its
  box; only a very wide logo shows whole. The trade picture only
  stands in when there is no photo.
- The files in `public/images/trades` and `public/images/rooms` are copies of the app's. We made them
  ourselves (`tools/trade-pictures`), so there is no licence to respect. Change them in both places.
- White words on a room photo need `photo-shade` under them.
- They show the trade, not the provider's own work, so never use them inside a portfolio.

## App icon

The logo pin in mustard on near-black. From 180px up it is the 3D pin; below that, and in one colour, the flat
logo. The app opens with the 3D pin on white. All sizes come from `tools/trade-pictures/icons.py`; do not edit
them by hand.

## Search engines

- Every public page takes its title, description and address from `pageMetadata()` in `lib/seo.ts`. Never put a
  canonical address in the root layout: pages without their own would claim to be the home page.
- Each service has a page at `/categories/<slug>`, written in `lib/service-pages.ts`. A service nobody offers
  yet says "noindex" and stays out of the sitemap until the first provider joins. Link to these pages, not to a
  search with an id.
- The home and service pages also exist in Kinyarwanda under `/rw` (`lib/page-language.ts`); there the address
  decides the language, on the server too. Pass links between these pages through `useLocalPath()`.
- Private pages go in `PRIVATE_ROUTES` in `next.config.mjs`.

## The landing page

The question and the Ask AI box on the left, a room with real providers on the right (`components/home/hero.tsx`).
The providers who do the job in the box turn `sun`. Only real providers may stand there; with none, the room
stands alone.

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
| Provider in a list | `ProviderCard`: picture on top; at the side on phones. `shape="tall"` for two in a row on phones, `shape="row"` beside a map or in the AI answers |
| What a trade looks like | `TradePicture` |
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

The same clean shop window, made for a phone.

- **Colours.** White page, light grey cards (`surface`), near-black for actions
  and chosen things (`primary`, `night`), mustard (`gold`) as a small accent.
  Green, red and blue only carry a meaning: success, danger, information.
- **Pictures are the signature.** Every trade has its own 3D picture in
  `assets/trades`, and there are four room scenes in `assets/rooms` for banners
  and the first pages. We made them ourselves, so there is no licence to
  respect. Always take a trade's picture from `tradeFor()` in
  `src/theme/trades.ts`, or show a `TradeTile` or `TradePicture`. A trade
  we have no picture for shows the toolbox. A new picture is a transparent WebP of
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
