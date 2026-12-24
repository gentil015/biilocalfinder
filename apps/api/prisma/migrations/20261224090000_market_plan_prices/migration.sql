-- Monthly plan prices set from the Rwandan market (see docs/PRICING.md).
-- Changes a price only while it is still the old default, so a price an
-- administrator has already chosen is never overwritten.
UPDATE "subscription_plans" AS p
SET "price" = v.new_price, "updatedAt" = CURRENT_TIMESTAMP
FROM (VALUES
  ('INDIVIDUAL', 'STANDARD',  4890,  3000),
  ('INDIVIDUAL', 'PRO',      14960,  8000),
  ('TEAM',       'STANDARD', 10000,  6000),
  ('TEAM',       'PRO',      18000, 14000),
  ('BUSINESS',   'STANDARD', 15000, 10000),
  ('BUSINESS',   'PRO',      30000, 25000),
  ('AGENCY',     'STANDARD', 20000, 15000),
  ('AGENCY',     'PRO',      40000, 35000)
) AS v(workspace_type, plan_name, old_price, new_price)
WHERE p."workspaceType"::text = v.workspace_type
  AND upper(p."name") = v.plan_name
  AND p."price" = v.old_price;
