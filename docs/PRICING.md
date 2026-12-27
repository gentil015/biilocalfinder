# Plan prices

Prices are per month in RWF. **Change them at `/admin/plans`**; no code change is needed. The
numbers here are the starting point, set on 24 December 2026.

| Provider | Free | Standard | Pro | Before (Standard / Pro) |
|---|---|---|---|---|
| Individual | 0 | 3,000 | 8,000 | 4,890 / 14,960 |
| Team | 0 | 6,000 | 14,000 | 10,000 / 18,000 |
| Business | 0 | 10,000 | 25,000 | 15,000 / 30,000 |
| Agency | 0 | 15,000 | 35,000 | 20,000 / 40,000 |

## What the market shows

- **Pay is low.** Employees earned a median of 39,000 and a mean of 83,110 a month in 2025; 20.8%
  earned 100,000 or more ([NISR Labour Force Survey 2025][lfs], table 4.9). The old 4,890 was 12.5%
  of the median; 3,000 is 7.7% of the median and 3.6% of the mean.
- **Most businesses are tiny.** 92.2% of enterprises have 1 to 3 workers, and 94.8% sell less than
  12 million a year, or 1 million a month ([Establishment Census 2023][census]). Business Pro at
  25,000 is 2.5% of that ceiling.
- **Local sellers already pay to be listed.** [Murukali][murukali] charges 50,000 a year (about 4,170
  a month) plus 10% of each order. We take nothing from jobs.
- **One job advert** on [Great Rwanda Jobs][jobs] costs 13,000 to 40,000, so Business Standard costs
  less than the cheapest single advert.

## What is judgement, not data

No Rwandan home-services platform we found publishes its provider fees, and there is no reliable
public price list for plumbers or electricians. The steps between provider types are a judgement:
larger providers share the cost between more people. Watch how many providers move from Free to
Standard in the first two or three months, then adjust.

## What each plan allows

See [BUSINESS_TOOLS.md](BUSINESS_TOOLS.md). Prices and what each plan allows are both edited in
Admin → Plans and prices.

## The reasons we show

The plan page and the provider home (website and app) say why a plan is worth its price. The reasons come
from the plan's own limits and tools, compared with the plan below it, so a change in Admin changes them
and nothing is promised that a plan does not add. The order for each provider type and the texts are in
`apps/web/lib/plan-reasons.ts` and `apps/mobile/src/utils/plan-reasons.ts`; change both.

"Be seen sooner in search" appears for plans with a higher `search_visibility_multiplier` than the plan
below: 1.2 for Standard and 1.5 for Pro, the same for every provider type. It multiplies the search score,
so rating, distance and availability still count. The `visibility` words on plans have no effect.

## How a change behaves

- A new price applies to the next payment. Time already paid for does not change.
- The Free plan cannot be given a price, and a paid plan cannot be set to 0.
- Every change is recorded in Activity history with the old price.
- Running the database seed again does not overwrite prices or limits.

[lfs]: https://statistics.gov.rw/sites/default/files/documents/2026-03/Annual%20LFS%202025%20Report..pdf
[census]: https://statistics.gov.rw/sites/default/files/documents/2025-01/Establishment%20Census%202023.pdf
[murukali]: https://murukali.com/pages/seller-profile-1
[jobs]: https://cdn.greatrwandajobs.com/employer/service-pricing
