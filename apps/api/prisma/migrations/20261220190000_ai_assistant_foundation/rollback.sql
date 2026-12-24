-- Rollback for 20261220190000_ai_assistant_foundation.
-- Destructive: only run after confirming no AI history needs preserving.
DROP TABLE IF EXISTS "ai_feedback";
DROP TABLE IF EXISTS "ai_tool_calls";
DROP TABLE IF EXISTS "ai_booking_drafts";
DROP TABLE IF EXISTS "ai_messages";
DROP TABLE IF EXISTS "ai_conversations";
DROP TABLE IF EXISTS "ai_usage_daily";
DROP TABLE IF EXISTS "ai_support_escalations";
