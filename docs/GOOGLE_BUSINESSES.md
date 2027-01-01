# More businesses on Google Maps

When a search finds fewer than 3 of our own providers, the website and the app
help the visitor look further.

**Without a key (free, what we use now):** a button opens the same search in
Google Maps, such as "plumber near Musanze, Rwanda". This is a
[Maps URL](https://developers.google.com/maps/documentation/urls/get-started):
no key, no billing, no limit. The words are ours, never the visitor's, and the
town is the nearest district. Beside it the visitor can ask BII to find someone.

**With a key (paid account needed):** a list of businesses from Google Maps
takes the place of the button. They are marked as not on BII LocalFinder and
not checked. They never get a badge, a price or a booking button. When Google
does not answer, or the searches of the day are used up, the button is back.

## Turn on the list

1. In Google Cloud, make a project with billing and turn on **Places API (New)**.
2. Make an API key. Limit it to **Places API (New)** only.
3. In Google Cloud, **APIs & Services → Places API (New) → Quotas**, set the
   daily limit of text searches to 150. This is a second lock next to our own.
4. Add a budget alert in Google Cloud Billing.
5. In Vercel, on the API project, add `GOOGLE_PLACES_API_KEY` for Production,
   then press Redeploy.

To turn it off, remove the key and redeploy. The free button stays.

## Rules we follow

- **Nothing is stored.** Google lets us keep only the place id. The answer is
  sent with `Cache-Control: no-store`. When a visitor asks us to call a
  business, we keep a link with its id in the admin note, not its name.
- **No other map.** Google's places may not be drawn on OpenStreetMap, so they
  are only a list.
- **Google's name** stands under the list and is not translated.
- **Privacy.** Google gets the kind of work (`src/google-businesses/trades.ts`)
  and the area rounded to about a kilometre. It never gets the visitor's words,
  name, number or internet address. Who opens the button is on Google's own
  site, where Google sees their internet address.

## Cost

One search asks for fields of the "Text Search Pro" price only. Google gives
5,000 of these a month for free (checked on 1 January 2027). We stop at 150 a
day, counted in Redis. If Redis does not answer, we do not ask Google.
Adding a phone number or a rating to the fields makes every search dearer.

## New category

Add its slug and the words for Google in `src/google-businesses/trades.ts`.
A category that is not in the list is never sent, and has no button.

## When the list does not show

Look in the Vercel logs of the API project for `Google Places answered`:

- `SERVICE_DISABLED`: enable Places API (New) in the project of the key.
- `BILLING_DISABLED`: link an active billing account to that project.
- `API_KEY_SERVICE_BLOCKED`: allow Places API (New) under the key's API restrictions.
- `API_KEY_HTTP_REFERRER_BLOCKED` or `API_KEY_IP_ADDRESS_BLOCKED`: set the key's application restriction to None.
