# Less CPU, stage A (1 January 2027)

No change to login, payments, the database, hosting or production settings.

## What changed

| # | Problem | Change | Measured |
| --- | --- | --- | --- |
| 1 | `sitemap.xml` asked the API 48 times, 44 of them for 22 services, and every 5 minutes instead of every hour | Reads the services from the list it already loads. One hour for all its data. Keeps the last good sitemap when the API is down | 48 → 3 requests, 12 → 1 times an hour at most |
| 2 | Each change was built three times in both Vercel projects, also when nothing in them changed. The test build on GitHub asked the live API | `ignoreCommand` in both `vercel.json`. The test build uses an address where nothing answers | A website build: 49 → 10 requests. On GitHub: 0 |
| 3 | The CDN never kept provider searches and service lists | `keepOnCdn`: 60 seconds, and 60 more while it gets a new answer | See below, after it is live |
| 4 | An open chat asked every 4 seconds, even with a live connection | Every 20 seconds while the live connection works, else 4 | 6 → 1 requests in 24 seconds |
| 5 | About 590 routine lines in the log at each start | `QuietStartLogger` on the live server | 593 → 4 lines. **No CPU saved** (about 1.04 s per start both ways) |

Found on the way: a chat opened right after connecting often got no live messages, because the join came before the
server knew who it was. The 4-second check hid it. The server waits now: 5 of 5 fresh openings got a message in under 50 ms.

## What the CDN may keep

Kept: provider search without a location, the public service list, and as before categories, services, plans and prices.
Never: errors, searches with a location, and anything that knows its visitor (ideas, a provider's page, bookings, chats, login).
A changed or stopped provider can still be in a search for up to 2 minutes.

## When a build is skipped

Only when the folder of that project is the same as in the last good build of that branch. A first build, "Redeploy", an
unknown commit or an error always build. After changing a setting in Vercel, press **Redeploy**; an empty commit is skipped.

## Measure it

Before, on the live API, 08:50–09:18 UTC on 1 January: **30.9 s** of CPU in 331 calls. **26.0 s (84%)** of it was
`/api/services` and `/api/search/providers`. 49 of those calls started a new server copy, at about 0.32 s of counted CPU each.
Most of that traffic was builds and the sitemap, not visitors.

After it is live, compare the same things:

1. Vercel → project `biilocalfinder` → **Observability → Functions**: Active CPU, by path. And **Usage → Active CPU** for
   the month: compare whole days, 3 to 7 days before and after, with about the same number of visitors.
2. Divide CPU by visitors (Analytics), or a busy day looks like a fault.
3. Cold starts for `/api/services` and `/api/search/providers` should almost disappear.
4. The CDN: ask twice, the second answer must say `HIT`:
   `curl -sI "https://api.biilocalfinder.com/api/search/providers?limit=8" -X GET | grep x-vercel-cache`
5. By query: metric `vercel.function_invocation.function_cpu_time_ms`, sum and count, by `requestPath` and
   `functionStartType`. The free plan only keeps the last 30 minutes.

## Not done yet

- The service pages (`/categories/…`) are made anew for each visit, although they say "every 10 minutes".
- The app asks for the list of chats every 15 seconds on every tab, for the unread number.
- Installed apps keep the old 4 seconds until they are updated.
