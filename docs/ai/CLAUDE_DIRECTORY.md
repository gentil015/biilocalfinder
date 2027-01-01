# Listing BII LocalFinder in the Claude directory

Until it is listed, each person adds the address by hand (see `MCP.md`). Listing is decided by Anthropic.
Rules read on 1 January 2027: [submission](https://claude.com/docs/connectors/building/submission),
[directory policy](https://support.claude.com/en/articles/13145358-anthropic-software-directory-policy).
Read them again before sending: they change.

## Ready or not

| They ask | State |
| --- | --- |
| HTTPS address on our own domain, Streamable HTTP | Ready |
| OAuth 2 for private tools | Ready |
| A title and a read-only or destructive hint on each tool; read and write apart | Ready |
| Clear errors, short answers, only the data that is needed | Ready |
| Public documentation | `https://biilocalfinder.com/ai-assistants` |
| Privacy policy that names assistants | `https://biilocalfinder.com/privacy#ai` |
| Support contact | The email and phone on the website |
| Icon | `https://biilocalfinder.com/icon-512.png`. The pages we read give no size |
| Three working examples | Below |
| Tried inside Claude | **Missing.** Do this first |
| A test account with sample data | **Missing.** A normal customer account with one open request and one booking. Never write its password in the form: a reviewer asks for it by email |
| A paid Claude plan (Pro, Max, Ultra, Team or Enterprise) | **The owner's task.** A free account cannot send |
| No sponsored content or paid placement | **To decide.** A paid provider plan gives a better place in search, and assistants get the same order. Either give assistants an order without plans, or ask Anthropic (mcp-review@anthropic.com) |

## Send it

[claude.ai/directory/manage](https://claude.ai/directory/manage) → **Submit new** → **MCP connector**.
Steps: connection, tools, listing, use cases, company, authentication, data handling, test and launch, compliance, review.
First comes an automatic check. Then press **Publish**. They give no fixed time. The short name in the link can never be changed.

## Texts

**Address:** `https://api.biilocalfinder.com/api/mcp`

**Name:** BII LocalFinder

**One line:** Find, compare and ask local service providers in Rwanda for a price, and follow your bookings.

**Description:**

> BII LocalFinder is a marketplace for local services in Rwanda, such as plumbers, electricians, cleaners and photographers.
> Claude can search providers by service, place, listed price, rating and working days, and compare up to three. No account is needed for that.
> Customers who connect their account can see their bookings, ask a provider for a price, read the answers, and cancel.
> Claude shows every detail before anything is sent. Prices are accepted by the customer on our website, and the customer pays the provider directly.
> Providers are in Rwanda. In some places few have joined yet.

**Examples:**

1. "Find me a plumber in Kigali who works on Monday. My kitchen pipe is leaking."
2. "Compare the first two photographers and their listed prices."
3. "Ask this cleaner for a price for Saturday at 9 in Remera." → details, yes, sent. Later: "Did they answer?"

**Sign-in:** OAuth, asked only for private tools. Rights: `bookings:read`, `bookings:write`.

**Data:** the customer's own bookings, requests and prices, and the contact details of a provider with an open job.
No health data and no card data. No tool moves money or accepts a price.

After it is listed, tell Anthropic about important changes to tools, data or the address.
