# Rebuild checklist

Goal: a first-time smartphone user can get a job done without help. "Verified" means it
was exercised in a real browser against a local database.

## How the product works

- **Client:** Home · Search · My jobs (requests + bookings) · Messages · Account.
- **Provider:** Home (what needs me now) · Requests · Bookings · Messages · Menu. Messages,
  bookings and notifications open inside the provider workspace.
- **Admin:** grouped menu; the overview lists only what is waiting for a decision.
- **One search box.** A few words search providers; a sentence goes to "Find someone for me".
- **AI has two places:** that search box and the Help page.
- **Words:** request → offer → booking. Do not reintroduce "quote" in the interface. The
  Terms keep their own wording: they are versioned and users have accepted them.

## Local setup

`npm --prefix apps/api run db:setup`, then `prisma:seed`, then `prisma:demo`.

The `.env` files in this checkout point at PRODUCTION (database, email, storage). Override
them before starting the API locally. Pushing to `main` applies migrations to production.

## Verified on the website (real browser, local database)

1. Visitor writes a request, signs up, nothing is lost, request is sent.
2. Provider sees it on Home and sends a price.
3. Client sees the offer on Home and accepts it; a booking is created.
4. Provider confirms, starts and completes; client writes a review and it is saved.
5. Provider edits a service price; hourly and daily prices stay hourly and daily.
6. Provider sees their plan, usage and (without payment keys) how to change plan.
7. Provider uploads a document; admin approves it.
8. New provider: sign up, two setup screens, first service, findable in search.
9. Every main page loads at phone width with no overflow or errors (client pages in French).

## Mobile app

Same structure and wording as the website for: tabs, client home, provider home, provider
requests, asking for help, Find for me, provider page, booking and review, search, account,
settings, plan and billing, photos of work, working hours, verification, job problems, team
and businesses, get more clients. Checked with type checks, rendered-screen tests
(`tests/*screens.test.tsx`) and an Android bundle. **Not yet run on a phone.**

Shared copy lives in `src/i18n/core-messages.ts`.

Search results carry `serviceNames`, never `services`: installed app versions read
`services` as full offering records and would break.

## Plan prices

Editable at `/admin/plans`; reasons in `docs/PRICING.md`.

## Remaining

- Mobile: run it on a real phone.
- Live Pesapal payment: needs real keys; only covered by unit tests.
- AI answers: no AI keys were used locally, so replies were not exercised.
- Admin roles: there is a single ADMIN role. Limited roles (support, moderator) need a
  schema change and a decision on who may do what.
- Translations: main journeys are covered in fr, rw, sw, es; admin and some settings are
  still English. Kinyarwanda and Swahili need a native reviewer.
