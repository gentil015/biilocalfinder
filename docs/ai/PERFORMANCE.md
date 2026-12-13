# BII LocalFinder AI — Performance & Streaming Report

Date: 2026-12-13

Scope: make the existing AI stack feel fast and reliable on web and mobile
without rebuilding it. Find For Me / Connect For Me behaviour, accounts,
permissions, marketplace flows, providers and infrastructure are unchanged.

All numbers below are **measured**, not estimated. They come from
`apps/api/scripts/ai-perf.ts`, a deterministic harness that replaces the
provider with a fake one (350 ms), the database with 12 ms, search with 60 ms
and availability with 30 ms. This isolates app/gateway overhead from
uncontrollable upstream latency. Live provider latency was not used for
before/after claims because the Gemini free tier is limited to ~5 requests per
minute and the database was not reachable for live runs.

Run it with:

```bash
cd apps/api
npx ts-node --transpile-only scripts/ai-perf.ts
```

## 1. Root causes found

1. **Settings read on every AI call.** `AiSettingsService.get()` hit the
   database for the single runtime row each turn (~12 ms in the harness), and
   the usage log write was awaited, adding ~14 ms before the response could
   return.
2. **No streaming anywhere.** The customer assistant returned only after the
   whole JSON object was generated and validated, so "first visible text" was
   identical to "complete response".
3. **Translation cache keyed by message id + text length.** The same sentence
   reused in another message triggered a new paid call, and translating text
   whose source already matched the target still called the model.
4. **Prompt catalog reloaded per turn.** Customer assist and search parse each
   loaded the active service catalog (and search attributes) from Postgres on
   every request just to build the prompt.
5. **No cancellation or provider deadlines.** Closing the widget or leaving the
   screen still paid for the full generation; a hung upstream could hold the
   request open indefinitely.
6. **Client UX was a spinner.** Web and mobile showed a typing indicator until
   the entire structured answer arrived, with no Stop control.
7. **Model routing was one-size-fits-all.** Cheap, structured turns (translation,
   search parsing, short provider replies) waited on the most capable model.

## 2. Changes made

### Backend

- `apps/api/src/ai/ai.settings.service.ts` — 30 s in-process cache
  (`AI_SETTINGS_CACHE_MS`) invalidated on admin update; per-task provider and
  model routing; fast-task defaults (`AI_FAST_PROVIDER`, `AI_FAST_TASKS`).
- `apps/api/src/ai/ai.gateway.service.ts` — cached settings on the hot path,
  per-task deadlines, abort signals, streaming (`delta` → `done`/`error`),
  first-token/provider/total timings, fire-and-forget usage logging, fallback
  only before the first delta (never duplicates text), structured debug line
  per call.
- `apps/api/src/ai/providers/http-json.util.ts` — linked timeout + abort signal
  for every provider call; SSE reader; JSON extractor.
- `apps/api/src/ai/providers/{gemini,openai-compatible,anthropic}.provider.ts` —
  deadlines/cancellation on all calls; SSE streaming for Gemini and
  OpenAI-compatible providers (Groq/OpenAI).
- `apps/api/src/customer-assist/customer-assist.service.ts` — cached catalog,
  parallel catalog + identity load, `chatStream()` with bounded visible output,
  abort-aware fallback, validated result authoritative over the live preview.
- `apps/api/src/customer-assist/reply-stream.util.ts` — chunk-safe extractor
  that emits **only** the `"reply"` string, never JSON keys, prompts or
  reasoning.
- `apps/api/src/customer-assist/customer-assist.controller.ts` — SSE endpoint
  `POST /api/customer-assist/chat/stream`, proxy no-buffering headers, abort on
  client close.
- `apps/api/src/search-assist/search-assist.service.ts` — cached catalog +
  attribute schema (`AI_CATALOG_CACHE_MS`).
- `apps/api/src/messaging/messaging-ai.service.ts` — translation cache keyed by
  SHA-1(text)+target language, skip when source == target, 6 s timeout,
  originals returned unchanged.

### Web

- `apps/web/lib/api.ts` — `customerAssistChatStream()` that mirrors cookie auth,
  CSRF, workspace header and one-shot refresh, parses SSE, and falls back to
  the existing `/chat` on older deployments.
- `apps/web/components/customer-assist/customer-assist-widget.tsx` — assistant
  bubble appears immediately, appends deltas, keeps the typing indicator until
  the first token, Stop button aborts the provider call, partial text is kept
  and marked stopped, duplicate submits still blocked.

### Mobile

- `apps/mobile/src/services/api/client.ts` — `apiStreamRequest()` returning a
  streaming `Response` with auth/refresh/workspace handling and a
  connect-only timeout.
- `apps/mobile/src/services/api/endpoints/parity-customer.ts` — SSE client with
  a small carry-over UTF-8 decoder (no `TextDecoder` dependency in Hermes),
  one-shot fallback, no duplicate text on interruption.
- `apps/mobile/app/assistant.tsx` — progressive rendering, auto-scroll, Stop
  (keeps the partial answer), no duplicate submits.

### Config / docs

- `.env.example` — fast routing, per-task timeouts and cache TTLs documented.
- `README.md` — streaming, deadlines, caches and routing behaviour.

## 3. Measured before / after

Deterministic harness, fake provider = 350 ms.

| Scenario | Before | After | Change |
|---|---|---|---|
| Gateway cold call (incl. settings) | 370.9 ms | 363.7 ms | −7 ms |
| Gateway warm overhead per call | **~26.2 ms** | **~1.05 ms** | **−25 ms** |
| Customer assist (guest), first call | 364.4 ms | 368.0 ms | cold caches; comparable |
| Customer assist (guest), warm | ~364 ms | ~351.0 ms | **−13 ms** |
| Find For Me (AI 350 + search 60 + availability 30) | 441.6 ms | 441.5 ms | ~0 (external-bound) |
| Translation, cold | 364 ms | 364.7 ms | ~0 |
| Translation, same message re-opened | 12.4 ms | 12.7 ms | unchanged |
| Translation, same text in a **different** message | **363.7 ms** | **11.8 ms** | **−352 ms (no AI call)** |
| First visible assistant character | = full response | **181 ms** | see below |
| Full assistant response (same provider timing) | 614.8 ms | 617.0 ms | no added total latency |

Streaming scenario: provider emits the first token at 180 ms and finishes at
600 ms.

- Non-streaming: first visible text at **614.8 ms** (only after completion).
- Streaming: first visible text at **181.0 ms**, complete at **617.0 ms**.

So streaming improves perceived latency by ~434 ms (≈70%) on that shape of
answer without making the total slower. A real provider's first-token time
determines the gain; nothing is faked client-side.

### Why Find For Me is unchanged

The harness attributes only ~1.5 ms to application overhead; the remaining
440 ms is the AI call (350), search/ranking (60) and availability (30) run in
parallel. The earlier Find/Connect work (indexes, single-query paths, bounded
concurrency, provider-invention guards) is preserved; further gains there
require reducing those upstream calls, which is outside this change.

## 4. Provider / model configuration

- Default provider: **Gemini** (`AI_DEFAULT_PROVIDER=gemini`).
- Fallback chain: **Gemini → Groq** (`AI_FALLBACK_PROVIDERS=gemini,groq`);
  unconfigured providers are skipped automatically; rate-limited providers cool
  down for `AI_PROVIDER_COOLDOWN_MS` (60 s).
- Fast tasks: `AI_FAST_TASKS=translation,search_parse,provider_reply` prefer
  `AI_FAST_PROVIDER=groq` when configured; complex chat stays on Gemini.
- Per-task provider/model overrides are supported by runtime AI settings
  (`taskProviders`, `taskModels`).
- Deadlines: `AI_TIMEOUT_MS=12000` (default), `AI_TIMEOUT_MS_SIMPLE=8000`
  (translation/search parse/provider reply/support), plus
  `AI_TIMEOUT_MS_TRANSLATION=6000`.
- Caches: `AI_SETTINGS_CACHE_MS=30000`, `AI_CATALOG_CACHE_MS=60000`.
- Keys remain backend-only. Gemini reasoning/thought parts are filtered; only
  the user-facing `reply` is streamed, and the system prompt is never sent to
  a client.

## 5. Reliability

- Every provider call has a hard deadline; client disconnect aborts it.
- Fallback happens only before any visible token, so text is never duplicated.
- Stream failure before text falls back to the one-shot endpoint; failure after
  text surfaces an interruption and keeps what the user saw.
- AI failures stay inside the AI endpoints — search, requests, quotes,
  bookings and messaging continue to work.
- Usage logging is fire-and-forget and cannot fail a user request.
- Web/mobile stream clients fall back to `POST /customer-assist/chat` when a
  deployment does not expose SSE.

## 6. Tests

Measured on this change:

- Targeted API suites (`src/ai`, `src/customer-assist`, `src/search-assist`,
  `src/find-for-me`, `src/messaging/messaging-ai.service.spec.ts`): **54 passed**.
- New tests: `ai.gateway.service.spec.ts` (streaming, fallback before/after
  first delta, cancellation, non-streaming provider, no-provider error,
  settings cache) and `reply-stream.util.spec.ts`; `customer-assist.service.spec.ts`
  gained four `chatStream` cases.
- Full API suite: **474 passed, 4 failed**. The 4 failures are pre-existing and
  in files untouched by this change: `service-offerings.service.spec.ts`
  (constructor arity), `notifications.processor.spec.ts` (email template),
  `notifications.service.spec.ts` (reminder filter), `messaging.service.spec.ts`
  (read-event timestamp).
- Type checks: API, web and mobile all clean (API `tsc` still reports the two
  pre-existing errors in `quotes.service.ts` and the service-offerings spec).

## 7. Remaining bottlenecks

- **Provider generation time dominates** (1–5 s typical). Streaming improves
  perceived speed; it cannot shorten total generation.
- **Gemini free-tier throttling** forces Groq fallback and adds latency. A paid
  tier or higher limits would remove that.
- **Find For Me is external-call-bound**, not app-bound; further gains need
  cheaper search/availability or tighter ranking, not AI changes.
- **Caches are per-process.** Multiple API instances each warm their own
  settings/catalog/translation caches; Redis sharing would help at scale.
- **SSE buffering through third-party proxies/CDNs** is mitigated
  (`X-Accel-Buffering: no`, `no-transform`) but was not verified against a live
  deployment in this environment.
- Live end-to-end provider timings still need a quota-safe measurement run on
  staging.

## 8. Follow-up: prompt payload & retrieval (measured)

The largest remaining latency source was the prompt itself. Both AI services
serialized the **entire active catalog** into every request: 803 active
services across 207 categories. That is ~91,876 characters (~25k input tokens)
before the conversation, on every turn.

Live A/B against Gemini 3 Flash (same system prompt, same question):

| Prompt payload | Approx input tokens | First token | Total |
|---|---|---|---|
| Full catalog (previous) | ~25,200 | **9,449 ms** | 9,461 ms |
| Category index + relevant services | ~5,300 | **1,473 ms** | 1,992 ms |

Changes:

- `apps/api/src/common/utils/service-retrieval.ts` — dependency-free lexical
  retrieval over the cached catalog: fold/tokenize, multilingual concept
  expansion (EN/RW/FR/SW/ES), and name/slug/category scoring. Sends the
  category index plus at most 60 services that plausibly match the sentence; a
  miss falls back to `serviceName`/`keywords`/`searchQuery`, so it cannot block
  a search. Runs in microseconds and never touches the DB or network.
- `apps/api/src/ai/ai-customer-assist.adapter.ts` — sends category lines and
  candidate `serviceKey: name` lines instead of a JSON dump of all services;
  history capped at 6 turns.
- `apps/api/src/search-assist/search-assist.service.ts` — sends only matching
  services and the attributes of their categories, and loads all attributes in
  **one bulk query** (`getAttributesForCategories`) instead of one query per
  category (207 parallel queries previously exhausted the 5-connection pool).
- `apps/api/src/customer-assist/customer-assist.service.ts` and
  `search-assist.service.ts` — stale-while-revalidate catalog cache: an expired
  entry is served instantly while one background refresh runs. The multi-second
  catalog load no longer lands inside a user's time-to-first-token at a TTL
  boundary.
- `apps/api/src/ai/providers/gemini.provider.ts` — Gemini 3 Flash uses
  `thinkingLevel: "minimal"` (was `low`, and default is `high`); Gemini 2.5
  Flash uses `thinkingBudget: 0`; `GEMINI_THINKING_LEVEL` /
  `GEMINI_THINKING_BUDGET` override. Lowercase is required — an omitted or
  non-lowercase value falls back to high thinking.
- `apps/api/src/customer-assist/customer-assist.interface.ts` — system prompt
  trimmed from 8,210 to 7,166 characters (~2,053 → ~1,792 tokens) with no facts
  or rules removed.

Real adapter, live (Gemini free tier, so single samples and some variance):

| Turn | First streamed delta | Total |
|---|---|---|
| Plumbing request | 3,291 ms | 3,481 ms |
| "How do I post a request…" | 2,105 ms | 2,732 ms |
| "find Dushime gentil" | 1,506 ms | 1,715 ms |

Search parse, live: provider 1,405 ms; **2,066 ms** warm end-to-end for
"find Dushime gentil" (correct provider filter), versus a 3,782 ms first call
that also paid the one-off catalog load.

The retrieval path is covered by `service-retrieval.spec.ts`; the thinking
configuration by `gemini.provider.spec.ts`.

