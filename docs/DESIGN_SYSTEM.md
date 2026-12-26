# BII LocalFinder web design system

"Trusted local craft": calm, precise, and clearly from Rwanda. This replaces `docs/design-system.md`,
which describes the retired green-and-ivory style. It covers `apps/web`; the mobile app has its own theme.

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

## Rules

- Touch targets are 44px. `btn-sm` (36px) is for dense tables on a computer.
- One primary button per view. It says what happens: "Send offer", not "Submit".
- Focus is always visible; do not remove the ring.
- Motion is 150 to 220ms and only explains a change. `prefers-reduced-motion` turns it off.
- Every text goes through `translateMessage` or `t`, with rows for fr, rw, sw and es.
- Money goes through `useCurrency().formatMoney`; visitors see RWF. The platform never handles the client's payment, so never write as if it does.
- Never show a number, review or partner that is not in the database.
