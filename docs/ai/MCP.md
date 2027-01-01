# AI assistants and BII LocalFinder (MCP)

Lets assistants outside our app, Claude first, use the real marketplace through the
[Model Context Protocol](https://modelcontextprotocol.io). The assistant understands the sentence; our API
searches and decides. We pay for no AI model in this path.

## Status

| Phase | What | State |
| --- | --- | --- |
| 1 | MCP server and 9 read-only tools, without sign-in | Built and tested with the official client. Not yet tried inside Claude: that needs it on the live API |
| 2 | Sign-in for assistants (OAuth 2.1), consent page, list of connected assistants, own bookings and contact details | Planned |
| 3 | Ask for a price, accept a price, cancel | Planned |
| 4 | Limits per customer, audit page for admins, listing in the Claude directory | Planned |

## What the code already had

| Need | Already there | Used for MCP |
| --- | --- | --- |
| Search | `PROVIDER_SEARCH_SERVICE` (Postgres, distance, trade words in Kinyarwanda) | Yes, unchanged |
| Places | `MAP_PROVIDER.geocode` | Yes |
| Profiles, comparison | `ProvidersService` | Yes |
| Listed prices | `ServiceOfferingsService.listPublic` | Yes |
| Working days | `AvailabilityService` | Yes |
| Removing phone numbers and hostile text | `AiSafetyService` | Yes |
| Jobs and prices | `ServiceRequestsService`, `QuotesService` | Phase 3 |
| Bookings | `BookingsService`, `BookingStateMachine` | Phases 2 and 3 |
| Contact details | `contactThroughJob`: only after an accepted price | Phase 2, same rule |
| Messages to people | `NotificationsService` | Phase 3, sent by the same services |

### How a booking is really made

There is no "create booking" in the marketplace, and the integration must not invent one:

1. The client sends a **request** (`ServiceRequestsService.create`).
2. A provider answers with a **price** (`QuotesService.create`).
3. The client **accepts** it. Only that creates a booking (`QuotesService.accept`).

So an assistant cannot finish a booking in one step: a provider has to answer first, which can take minutes or hours.
`create_booking` will therefore send the request, and a further tool will accept a price.
Working days are what providers shared. No hour is held for anyone.

### Gaps that matter for outside assistants

| Gap | Answer |
| --- | --- |
| A normal login token can do everything its owner can | Never given to an assistant. Phase 2 makes separate tokens with few rights |
| Limits are counted per internet address, and all Claude users share a few addresses | The MCP address has its own limit now; phase 4 counts per customer |
| Limits are counted in the memory of each server machine | Good enough for reading. Writes will be counted in the database |
| Sending the same request twice makes two requests | Phase 3 uses a one-time draft, kept in the database |
| A request can name a provider who does not offer that service | Phase 3 starts from a service of that provider (`serviceOfferingId`) |

## Architecture

```mermaid
flowchart LR
  P[Customer] --> A[Claude or another assistant]
  A -- "MCP over HTTPS" --> M["/api/mcp (McpController)"]
  M --> S[McpMarketplaceService]
  S --> X[Search, providers, offers, availability]
  X --> D[(Postgres)]
  A -. "phase 2: sign-in" .-> O[OAuth and consent page]
  O -. "token with few rights" .-> M
  S -. "phase 3" .-> B[Requests, quotes, bookings, notifications]
```

- It runs inside the API (`apps/api/src/mcp`), so there is no new server to pay for.
- Transport: Streamable HTTP, without sessions, answers as JSON. Any two requests may reach different machines.
- Library: `@modelcontextprotocol/sdk`, loaded on the first MCP request only.
- Nothing in it is specific to Claude.

| File | Job |
| --- | --- |
| `mcp.controller.ts` | HTTP: limit, origin, on/off |
| `mcp-server.ts` | Tools, their arguments and descriptions |
| `mcp-marketplace.service.ts` | Calls the services of the marketplace and shapes the answer |

## Tools

All are read-only. Unknown arguments are refused. `tools/list` gives the exact schemas.

| Tool | Arguments (`?` = optional) |
| --- | --- |
| `search_services` | `query?`, `limit?` (1–30) |
| `search_providers` | `query?`, `service_id?`, `place?`, `radius_km?`, `available_now?`, `available_on?`, `verified_only?`, `max_price?`, `min_rating?`, `sort?`, `page?`, `limit?` (1–20). At least one of the first three |
| `find_nearby_providers` | The same without `sort`, with `place` or `latitude` and `longitude` |
| `get_provider_details` | `provider_id` |
| `get_provider_services` | `provider_id` |
| `compare_providers` | `provider_ids` (2–3) |
| `check_provider_availability` | `provider_id`, `date` |
| `get_provider_availability` | `provider_id` |
| `get_localfinder_information` | none |

Empty fields mean "not known". A provider without reviews has `rating: null`, not 0. `status: not_shared` means that the
provider never said when they work.

Planned with sign-in: `get_customer_bookings`, `get_booking_details`, `get_booking_status`,
`get_provider_contact_information`, `create_booking`, `cancel_booking`, and a tool that accepts a price.

## Security

**Now**
- Only what every visitor of the website can see. Suspended and unfinished providers are hidden.
- Phone numbers, emails and links are taken out of text written by people. Text that gives orders to an assistant is left out.
- Every argument is checked on our side, with limits on length, number and range.
- A browser on another website is refused (403). Assistants do not send an origin.
- Inner errors are logged and answered with a general sentence. What people ask for is not logged.

**Plan for sign-in (phase 2)**
- Our API is the OAuth 2.1 server: metadata at `/.well-known/oauth-protected-resource` and
  `/.well-known/oauth-authorization-server`, PKCE (S256) always, one-time codes, exact redirect addresses.
- Reading stays open. A private tool answers 401 with `WWW-Authenticate`, and Claude shows its sign-in card then.
- The customer logs in on our website and sees which assistant asks for what. We never give a password or login token away.
- Rights: `bookings:read` and `bookings:write`. Nothing for providers or admins; admin accounts cannot connect.
- Tokens are random and stored as hashes, tied to this address, short-lived, renewed with one-time refresh tokens.
  Using an old refresh token twice ends the connection.
- The customer sees connected assistants in their account and can end each one at once.

**Plan for bookings (phase 3)**
- Two steps. The first saves a draft and returns every detail. The second works once, for the same customer, for a short
  time, and uses the saved draft, not new arguments.
- Each change goes to the audit log with the connection that made it.

## Settings

| Variable | Where | Meaning |
| --- | --- | --- |
| `MCP_ENABLED` | API | Optional. `false` switches the MCP address off |
| `WEB_URL` | API | Already used for links in emails; also for links in answers |

There is no secret to add for phase 1.

## Deploy

It goes live with the API: merge into `main`. To stop it, set `MCP_ENABLED=false` on the API project and redeploy.
If a firewall is added later, it must let `160.79.104.0/21` and `153.61.208.0/20` (Claude) reach `/api/mcp`.

## Connect Claude

After it is live:

1. Claude → **Settings → Connectors → Add custom connector**.
2. Address: `https://api.biilocalfinder.com/api/mcp`. Leave the advanced fields empty.
3. In a chat: **+ → Connectors** and switch on BII LocalFinder.

Claude Code: `claude mcp add --transport http bii-localfinder https://api.biilocalfinder.com/api/mcp`

This adds it for **one person**. Other people do not see it until they add it too, or until it is in the Claude directory.
The directory needs: a paid Claude plan, OAuth for private tools, a title and hint on each tool (done), a documentation page,
a privacy policy that mentions assistants, a support contact, and a test account for a verified listing. Anthropic decides.
Other assistants with remote MCP use the same address; each has its own steps and rules.

### Example

> I need a plumber in Kigali. My kitchen pipe is leaking. Who is free today?

`search_providers { "query": "plumber", "place": "Kigali", "available_on": "2027-01-04" }` → real providers, with distance,
listed price, rating and whether they work that day.

## Test

```bash
cd apps/api
npx jest src/mcp
npx @modelcontextprotocol/inspector --cli http://localhost:4000/api/mcp --transport http --method tools/list
```

## Add another tool or assistant

- A tool: a method in `McpMarketplaceService` that calls an existing service, and one entry in `mcp-server.ts`.
  Never put a rule of the marketplace there.
- An assistant: nothing, if it speaks MCP. One that does not can use the same service behind another controller.
