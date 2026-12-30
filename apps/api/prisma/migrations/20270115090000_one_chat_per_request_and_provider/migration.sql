-- A request that several providers answer needs one private chat for each of
-- them. Nothing is deleted: only the rule "one chat per request" changes.
ALTER TABLE "conversations" ADD COLUMN "providerId" TEXT;
UPDATE "conversations" c SET "providerId" = p."providerId"
FROM "conversation_participants" p
WHERE p."conversationId" = c."id" AND p."providerId" IS NOT NULL;
ALTER TABLE "conversations" ADD CONSTRAINT "conversations_providerId_fkey" FOREIGN KEY ("providerId") REFERENCES "providers"("id") ON DELETE SET NULL ON UPDATE CASCADE;
CREATE UNIQUE INDEX "conversations_serviceRequestId_providerId_key" ON "conversations"("serviceRequestId", "providerId");
CREATE INDEX "conversations_providerId_idx" ON "conversations"("providerId");
DROP INDEX "conversations_serviceRequestId_key";
