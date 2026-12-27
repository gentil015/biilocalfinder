-- Messages that bring people back with something useful to do.
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'OFFER_WAITING';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'BOOK_AGAIN';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'FIRST_REQUEST_TIP';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'PROVIDER_TIP';
ALTER TYPE "NotificationType" ADD VALUE IF NOT EXISTS 'PROVIDER_DEMAND';

-- "How many did this person get lately?" is asked for every such message.
CREATE INDEX "notification_outbox_userId_createdAt_idx" ON "notification_outbox"("userId", "createdAt");

-- Two Swahili texts were wrong. Only the original texts change, never ones an admin wrote.
UPDATE "engagement_campaigns"
SET "bodyTemplate" = jsonb_set("bodyTemplate", '{sw}', '"Huduma zako {count} hazijasasishwa kwa muda. Hakikisha bei na upatikanaji bado ni sahihi."')
WHERE "key" = 'provider_service_refresh' AND "bodyTemplate"->>'sw' LIKE '[[0]]]%';
UPDATE "engagement_campaigns"
SET "titleTemplate" = jsonb_set("titleTemplate", '{sw}', '"Chaguo mpya tulizokuchagulia"')
WHERE "key" = 'weekly_discovery' AND "titleTemplate"->>'sw' = 'Chaguo mpya ulizochagua';
