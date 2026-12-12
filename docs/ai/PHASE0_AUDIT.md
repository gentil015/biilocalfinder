# BII LocalFinder AI — Phase 0 Audit (existing system)

Date: 2026-12-12 (repo audit)

## 1. Existing architecture summary

- **Monorepo**: `apps/api` (NestJS 10, Prisma/Postgres, Redis/BullMQ, Socket.IO), `apps/web` (Next.js 14 app router, React Query, Tailwind), `apps/mobile` (Expo/React Native), `packages/types` (minimal), `infra/`.
- **Auth/RBAC**: JWT cookie-based web auth (`/api/auth/*`, CSRF, refresh), role guards (`CLIENT/PROVIDER/ADMIN`), workspace context for provider scope.
- **Core marketplace**: users/client profiles/providers/workspaces, categories/services/service offerings, locations/service areas, search (Postgres FTS + PostGIS + optional pgvector semantic), service requests/quotes/bookings/reviews, messaging, notifications, favorites/saved searches, availability, portfolio/professional profile, verification, reports/disputes, subscriptions/payments, admin dashboards.
- **DB**: Prisma schema in `apps/api/prisma/schema.prisma` (PostgreSQL, pgvector/PostGIS-aware raw search). Migrations exist under `apps/api/prisma/migrations`.

## 2. Previous AI implementation inventory

| Area | Status | Notes |
|---|---|---|
| `apps/api/src/search-assist` | Implemented & integrated | NL search parsing -> validated `SearchFilters` + chips; providers: Groq, Gemini, Mock; public POST `/api/search-assist/parse` (throttled). |
| `apps/api/src/request-assist` | Implemented & integrated | Suggests request title/description/attribute values from text/image; Anthropic + Mock; POST `/api/request-assist/suggest` (auth, throttled). |
| `apps/api/src/booking-assist` | Implemented & integrated | Conversational booking/request prefill; Groq/Gemini/Mock; POST `/api/booking-assist/suggest` (auth). |
| `apps/api/src/customer-assist` | Implemented & integrated | Marketplace navigation assistant ("Ask BII Assistant"), role-aware context, action intents validated server-side; Groq/Gemini/Mock; POST `/api/customer-assist/chat` (public with optional auth context). |
| Web AI UI | Implemented | `search` page uses `searchAssistApi.parse`; `customer-assist-widget` globally mounted; request/booking assist components exist in flows. |
| Mobile AI UI | Partially/implemented | `apps/mobile/app/assistant.tsx` uses customer assist endpoint; mobile API client has assist methods. |
| Search ranking/semantic | Implemented | `RuleBasedRankingService`, pgvector embedding index (`search/embedding/*`), keyword+semantic OR search with safe probes. |
| Central AI Gateway | **Not implemented** | No single `ai` module; each assist module has its own provider interface/factory. |
| AI usage/cost tracking | **Not implemented** | No AI usage tables/logging/admin metrics. |
| Admin AI management | **Not implemented** | No AI provider/model/prompt/limits config UI/API. |
| Provider AI business tools | **Not implemented** (dedicated) | No description generator/profile optimizer/quote assistant/business insights AI endpoints. Customer assist can draft quotes but not a provider dashboard tool suite. |
| AI translation for messaging | **Not implemented** | No message translation endpoint/storage; UI i18n exists (en/rw/fr/sw/es) but not AI message translation. |
| AI conversation persistence | **Not implemented** (for assistant) | Messaging `Conversation` exists for user-to-user chat only; assistants are stateless. |

## 3. Existing AI provider integrations

- **Groq** (OpenAI-compatible chat completions, fetch-based): used by search/booking/customer assist. Env: `GROQ_API_KEY`, optional `GROQ_MODEL`.
- **Google Gemini** (`generateContent`, fetch-based): used by search/booking/customer assist. Env: `GEMINI_API_KEY`, optional `GEMINI_MODEL`.
- **Anthropic** (Messages API): used by request-assist (text+image). Env: `ANTHROPIC_API_KEY`.
- **Mock/offline providers**: all assist modules fall back when keys missing.
- **Embeddings**: `search/embedding` supports Voyage (`VOYAGE_API_KEY`) with hashing/mock fallback.

## 4. Reusable functionality (must reuse)

- Existing assist provider patterns (interface + env-selected provider + mock fallback + strict server-side validation).
- `ServicesService/CategoriesService/SearchProvider` for real catalog/search data.
- `PrismaService`, `ConfigModule`, BullMQ/Redis, auth guards, throttling, admin module patterns.
- Existing web `api.ts` auth/request handling and mobile API client.
- Existing locales (`en,rw,fr,sw,es` web/mobile; API locale validation supports same set).

## 5. Gaps / required work (selected, low-risk)

1. **Central BII AI Gateway module** (additive): provider registry/adapters, task-based model routing, prompt templates, timeout/rate/cost/usage logging, fallback, normalized response. New features use it; existing assist modules remain compatible.
2. **AI persistence/config**: minimal Prisma models for AI usage logs and AI feature/provider settings (admin-manageable). No breaking schema changes.
3. **Admin AI management**: endpoints + web admin page for feature toggles/provider status/model routing/usage/cost/errors.
4. **Provider AI business tools**: description generator, profile improvement suggestions, customer-reply assistant, quotation draft assistant, business insights summary. All use real provider data and require confirmation before applying/sending.
5. **Multilingual AI translation**: endpoint for translating user-provided message/request text; preserves original text; uses supported languages.
6. **Smart discovery/matching improvements**: expose match explanations in search results (rule-based from existing ranking signals) and keep AI parse wired to real search.
7. **Customer support/knowledge**: extend customer-assist system prompt with approved platform knowledge; add admin-editable knowledge entries (small).
8. **Mobile/web integration**: keep lightweight; reuse existing assistant/search screens/components; add provider tools entry points in existing dashboards.
9. **Tests/docs/env**: unit tests for gateway/routing/guards; update `.env.example` and docs.

## 6. Risks / constraints

- Do not break existing assist endpoints/contracts or search behavior.
- Do not send secrets/PII unnecessarily to model providers; keep redaction/validation.
- Avoid new heavy deps; prefer fetch-based adapters.
- AI must be optional/fallback-safe; marketplace works without AI keys.
- Prisma migration must be additive and safe for existing data.
- Mobile bundle: no local models, no heavy SDKs.

## 7. Proposed integration architecture

- Add `apps/api/src/ai/` (AiGatewayModule): `AiGatewayService` (single entrypoint), provider adapters (reuse Groq/Gemini/Anthropic/OpenAI-compatible generic), `AiPolicyService` (feature flags/limits/model routing from DB+env defaults), `AiUsageService` (logs), `AiPromptService` (versioned templates/defaults).
- New endpoints: `/api/ai/*` (provider tools/translate/support admin-safe operations) and `/api/admin/ai/*` (config/metrics). Existing `/search-assist`, `/booking-assist`, `/request-assist`, `/customer-assist` remain.
- New DB tables (additive): `AiUsageLog`, `AiSetting` (keyed config), `AiKnowledgeEntry` (optional small). No change to existing tables except relations none.

## 8. Required env vars (additive)

- `OPENAI_API_KEY` (optional), `OPENAI_MODEL` (optional)
- `AI_DEFAULT_PROVIDER` / per-task overrides (optional)
- `AI_USAGE_LOG_ENABLED` (optional, default true)
- Keep existing `GROQ_*`, `GEMINI_*`, `ANTHROPIC_API_KEY`, `VOYAGE_*`.

## 9. Implementation sequence (executed)

1. Audit (this doc). 
2. Add gateway + DB models/migration + usage logging. 
3. Add admin AI config/metrics endpoints and web admin page. 
4. Add provider AI tools + translation endpoints. 
5. Integrate web/mobile/provider dashboard entry points (lightweight). 
6. Tests, docs, env updates.
