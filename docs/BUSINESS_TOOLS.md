# Business tools: who may do what

Tools for running a business on BII LocalFinder. What each provider gets depends on two things:
the **provider type** and the **plan**. The API checks both on every call; the web only shows the result.

The table lives in `apps/api/src/subscriptions/plan-rules.ts`. An administrator can change every value
in **Admin → Plans and prices**. Order of precedence: admin value (`plan_entitlements`), then the plan's
own column, then this table.

## Free / Standard / Pro

| | Individual | Team | Business | Agency |
| --- | --- | --- | --- | --- |
| People in the team (with waiting invitations) | 1 / 1 / 1 | 2 / 6 / 15 | 2 / 10 / 30 | 2 / 8 / 20 |
| Saved offers | 1 / 10 / no limit | 2 / 15 / no limit | 3 / 20 / no limit | 3 / 20 / no limit |
| Calendar | all plans | – / yes / yes | – / yes / yes | – / yes / yes |
| Customer list and notes | – / yes / yes | – / yes / yes | – / yes / yes | – / yes / yes |
| Monthly report | – / yes / yes | – / yes / yes | – / yes / yes | – / yes / yes |
| Business name on top of PDFs | – / yes / yes | – / yes / yes | – / yes / yes | – / yes / yes |
| Download the report (CSV for Excel) | – / – / yes | – / – / yes | – / – / yes | – / – / yes |
| Results per person or provider | not for this type | – / – / yes | – / – / yes | – / – / yes |
| Branches | not for this type | not for this type | 1 / 3 / no limit | not for this type |
| Managed providers | not for this type | not for this type | not for this type | 3 / 15 / 50 |
| Jobs passed on each month | not for this type | not for this type | not for this type | 5 / no limit / no limit |
| Record of provider shares | not for this type | not for this type | not for this type | – / yes / yes |

Free for everyone: receiving requests (never limited), PDF offers and job summaries, planning a job,
marking a job as paid, and receiving jobs from an agency.

**After a downgrade nothing is deleted.** A business over its limit keeps everything and only cannot add more.

## Roles

- Owner: everything, and the only one who can join or leave an agency or change the plan.
- Manager: every tool on this page except those two.
- Member: the calendar with only their own jobs, and using saved offers.

## Passing a job on (agencies)

1. The agency invites a provider by email. The provider accepts from **Agency jobs**, with a verified email.
   A provider works with one agency at a time.
2. On an agreed booking, the agency passes the job with an optional share (never above the client's price).
   One provider at a time; the database enforces this (`job_delegations_one_open_per_booking`).
3. The provider accepts or refuses with a reason, does the job, and marks it finished.
4. The agency completes the booking and can record that it paid the provider.

What each side sees:

- The client keeps their agreement with the agency and sees the name of the provider who will come.
- The provider sees the city first; the address and the client's first name after accepting. Never the
  client's price, phone or email.
- The share is visible to the agency and that provider only.

Neither side can end the relation while a job is open. Cancelling a booking cancels the passed job and
tells the provider.

## Money

These are records, not payments. The platform does not handle money between clients, agencies and
providers. PDFs say they are not an RRA (EBM) tax invoice. A job summary becomes a "Receipt" only after
the provider marks the client as paid.

## Calendar

Times are in Rwanda time in reports, and in the device's time on the calendar. A job counts as 2 hours until someone sets a length. When only a day
was agreed (stored as midnight UTC) the job shows "No time set" and does not raise a clash, unless it
takes a full day or more.

## Deploying

Run `prisma migrate deploy` for `20261224180000_business_tools` **before** the new API starts. The
migration only adds tables, columns and enum values. Do not let `prisma migrate dev` generate a
replacement: its diff also drops the PostGIS and embedding columns that are managed in raw SQL.
