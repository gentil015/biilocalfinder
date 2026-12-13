# BII LocalFinder AI — Implementation Summary

## What existed before (reused)
- Assist modules already implemented: `search-assist`, `request-assist`, `booking-assist`, `customer-assist` (Groq/Gemini/Anthropic/mock, strict server-side validation, throttling).
- Search stack already real-data: Postgres FTS + PostGIS + pgvector semantic + rule-based ranking.
- Web/mobile assistant surfaces already present: search AI parse, `Ask BII Assistant` widget, mobile assistant screen, request assist.
- No existing central AI gateway, no AI usage/config tables, no admin AI management.

## Added (additive, backward-compatible)
- **Central AI Gateway** (`apps/api/src/ai/`): provider adapters (Groq, Gemini, Anthropic, OpenAI-compatible), task routing, env+DB settings, per-user rate limit, timeout/fallback, usage logging.
- **AI settings/usage persistence** (Prisma additive): `AiSetting`, `AiUsageLog`, `AiKnowledgeEntry`, enums `AiTaskType`/`AiProviderName`; migration `20261212190000_ai_platform`.
- **Admin AI management API/UI**: `GET/PATCH /api/admin/ai/settings`, `GET /api/admin/ai/usage`, web page `/admin/ai` linked from admin console.
- **Provider AI business tools API**: `/api/ai/provider/description`, `/profile-tips`, `/reply-draft`, `/quote-draft`, `/business-insights` (auth+role guarded, uses real provider data, drafts only).
- **Translation API**: `/api/ai/translate` (auth, preserves original text in response).
- **Provider dashboard AI tools page**: `/provider/ai` linked from provider dashboard.
- **Env/docs**: `.env.example` updated with AI provider/model/routing vars; Phase 0 audit + this summary.

## Safety/cost/performance
- No local models; external providers called from backend only.
- Keys server-side only; never exposed to frontend.
- Existing features remain functional when AI is disabled/unconfigured (fallback/mock/feature toggles).
- Rate limits, max tokens/context caps, usage logging, provider fallback.
- No duplicate DB/server; reuses Nest/Prisma/Redis/Next/Expo stack.

## Performance & streaming follow-up (2026-12-13)
- Customer assist streams the visible reply over SSE (web + mobile), with
  cancellation, first-token indicator, one-shot fallback and no exposed
  reasoning/prompt text.
- Gateway hot path no longer waits on settings reads or usage logging; runtime
  settings/catalog are cached, providers have deadlines and abort signals,
  fast tasks route to Groq when configured, and translation reuses a
  text+language cache.
- Measured before/after, root causes and remaining bottlenecks:
  [`docs/ai/PERFORMANCE.md`](./PERFORMANCE.md). Reproduce with
  `apps/api/scripts/ai-perf.ts`.

## Not fully completed / next work
- Refactor existing assist modules to call AiGateway internally (currently coexist; both safe).
- Persist assistant conversations with consent/retention policy (currently stateless by design).
- Full multilingual message translation UI inside messaging threads (API exists).
- Deeper admin prompt editor/knowledge CRUD UI (schema added).
- E2E tests for new AI admin/provider tools (unit/build checks done where possible).
- Real provider billing/cost dashboard from token pricing tables (estimated fields scaffolded).
