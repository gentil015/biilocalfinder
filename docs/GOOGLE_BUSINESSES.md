# More businesses on Google Maps

When a search finds fewer than 3 of our own providers, the website and the app
show businesses from Google Maps below them. They are marked as not on
BII LocalFinder and not checked. They never get a badge, a price or a booking
button. Without a key nothing is shown.

## Turn it on

1. In Google Cloud, make a project with billing and turn on **Places API (New)**.
2. Make an API key. Limit it to **Places API (New)** only.
3. In Google Cloud, **APIs & Services → Places API (New) → Quotas**, set the
   daily limit of text searches to 150. This is a second lock next to our own.
4. Add a budget alert in Google Cloud Billing.
5. In Vercel, on the API project, add `GOOGLE_PLACES_API_KEY` for Production,
   then press Redeploy.

To turn it off, remove the key and redeploy.

## Rules we follow

- **Nothing is stored.** Google lets us keep only the place id. The answer is
  sent with `Cache-Control: no-store`. When a visitor asks us to call a
  business, we keep a link with its id in the admin note, not its name.
- **No other map.** Google's places may not be drawn on OpenStreetMap, so they
  are only a list.
- **Google's name** stands under the list and is not translated.
- **Privacy.** Google gets the kind of work (`src/google-businesses/trades.ts`)
  and the area rounded to about a kilometre. It never gets the visitor's words,
  name, number or internet address.

## Cost

One search asks for fields of the "Text Search Pro" price only. Google gives
5,000 of these a month for free (checked on 1 January 2027). We stop at 150 a
day, counted in Redis. If Redis does not answer, we do not ask Google.
Adding a phone number or a rating to the fields makes every search dearer.

## New category

Add its slug and the words for Google in `src/google-businesses/trades.ts`.
A category that is not in the list is never sent.

## When nothing shows

Look in the Vercel logs of the API project for `Google Places answered`:

- `SERVICE_DISABLED`: enable Places API (New) in the project of the key.
- `BILLING_DISABLED`: link an active billing account to that project.
- `API_KEY_SERVICE_BLOCKED`: allow Places API (New) under the key's API restrictions.
- `API_KEY_HTTP_REFERRER_BLOCKED` or `API_KEY_IP_ADDRESS_BLOCKED`: set the key's application restriction to None.
