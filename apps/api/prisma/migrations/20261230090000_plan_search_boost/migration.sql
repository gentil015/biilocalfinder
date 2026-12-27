-- Paid teams, businesses and agencies get the same better place in search as
-- paid individuals: Standard 1.2, Pro 1.5. A value already set is kept.
UPDATE "subscription_plans"
SET "features" = COALESCE("features", '{}'::jsonb)
  || jsonb_build_object('search_visibility_multiplier', CASE "slug" WHEN 'pro' THEN 1.5 WHEN 'standard' THEN 1.2 ELSE 1 END)
WHERE "workspaceType" IN ('TEAM', 'BUSINESS', 'AGENCY')
  AND "slug" IN ('free', 'standard', 'pro')
  AND NOT COALESCE("features", '{}'::jsonb) ? 'search_visibility_multiplier';
