DO $$ BEGIN
  CREATE TYPE "PricingMode" AS ENUM ('FIXED', 'STARTING_FROM', 'DISCUSS');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE "MessageKind" AS ENUM ('TEXT', 'PRICE_OFFER', 'PRICE_AGREEMENT', 'BOOKING_CONFIRMED');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

ALTER TABLE "service_offerings"
  ADD COLUMN IF NOT EXISTS "pricingMode" "PricingMode" NOT NULL DEFAULT 'FIXED';

UPDATE "service_offerings"
SET "pricingMode" = CASE "priceType"::text
  WHEN 'STARTING_FROM' THEN 'STARTING_FROM'
  WHEN 'CUSTOM_QUOTE' THEN 'DISCUSS'
  ELSE 'FIXED'
END::"PricingMode";

ALTER TABLE "service_requests"
  ADD COLUMN IF NOT EXISTS "locationNote" TEXT;

ALTER TABLE "messages"
  ADD COLUMN IF NOT EXISTS "kind" "MessageKind" NOT NULL DEFAULT 'TEXT',
  ADD COLUMN IF NOT EXISTS "quoteId" TEXT,
  ADD COLUMN IF NOT EXISTS "quoteRevisionId" TEXT,
  ADD COLUMN IF NOT EXISTS "agreementId" TEXT;

CREATE TABLE IF NOT EXISTS "price_agreements" (
  "id" TEXT NOT NULL,
  "serviceRequestId" TEXT NOT NULL,
  "quoteId" TEXT NOT NULL,
  "quoteRevisionId" TEXT,
  "serviceTitle" TEXT NOT NULL,
  "requestTitle" TEXT NOT NULL,
  "finalPrice" DECIMAL(12,2) NOT NULL,
  "currency" TEXT NOT NULL,
  "conditions" TEXT,
  "includedItems" TEXT[] DEFAULT ARRAY[]::TEXT[],
  "excludedItems" TEXT[] DEFAULT ARRAY[]::TEXT[],
  "snapshot" JSONB NOT NULL,
  "clientUserId" TEXT NOT NULL,
  "providerUserId" TEXT NOT NULL,
  "clientAgreedAt" TIMESTAMP(3) NOT NULL,
  "providerAgreedAt" TIMESTAMP(3) NOT NULL,
  "agreedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "price_agreements_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "price_agreements_serviceRequestId_key" ON "price_agreements"("serviceRequestId");
CREATE UNIQUE INDEX IF NOT EXISTS "price_agreements_quoteId_key" ON "price_agreements"("quoteId");
CREATE INDEX IF NOT EXISTS "price_agreements_clientUserId_idx" ON "price_agreements"("clientUserId");
CREATE INDEX IF NOT EXISTS "price_agreements_providerUserId_idx" ON "price_agreements"("providerUserId");

ALTER TABLE "price_agreements"
  ADD CONSTRAINT "price_agreements_serviceRequestId_fkey"
  FOREIGN KEY ("serviceRequestId") REFERENCES "service_requests"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "price_agreements_quoteId_fkey"
  FOREIGN KEY ("quoteId") REFERENCES "quotes"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "price_agreements_quoteRevisionId_fkey"
  FOREIGN KEY ("quoteRevisionId") REFERENCES "quote_revisions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "bookings"
  ADD COLUMN IF NOT EXISTS "agreementId" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "bookings_agreementId_key" ON "bookings"("agreementId");
CREATE INDEX IF NOT EXISTS "messages_quoteId_idx" ON "messages"("quoteId");
CREATE INDEX IF NOT EXISTS "messages_quoteRevisionId_idx" ON "messages"("quoteRevisionId");
CREATE INDEX IF NOT EXISTS "messages_agreementId_idx" ON "messages"("agreementId");

ALTER TABLE "messages"
  ADD CONSTRAINT "messages_quoteId_fkey"
  FOREIGN KEY ("quoteId") REFERENCES "quotes"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "messages_quoteRevisionId_fkey"
  FOREIGN KEY ("quoteRevisionId") REFERENCES "quote_revisions"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  ADD CONSTRAINT "messages_agreementId_fkey"
  FOREIGN KEY ("agreementId") REFERENCES "price_agreements"("id") ON DELETE SET NULL ON UPDATE CASCADE;

INSERT INTO "price_agreements" (
  "id", "serviceRequestId", "quoteId", "serviceTitle", "requestTitle",
  "finalPrice", "currency", "conditions", "includedItems", "excludedItems",
  "snapshot", "clientUserId", "providerUserId",
  "clientAgreedAt", "providerAgreedAt", "agreedAt", "createdAt"
)
SELECT
  md5(b.id || '-agreement')::uuid::text,
  b."serviceRequestId",
  b."quoteId",
  COALESCE(so.title, s.name, sr.title),
  sr.title,
  b."agreedPrice",
  b.currency,
  q.description,
  COALESCE(q."includedItems", ARRAY[]::TEXT[]),
  COALESCE(q."excludedItems", ARRAY[]::TEXT[]),
  jsonb_build_object(
    'serviceTitle', COALESCE(so.title, s.name, sr.title),
    'requestTitle', sr.title,
    'finalPrice', b."agreedPrice"::text,
    'currency', b.currency,
    'description', q.description,
    'materials', q.materials,
    'includedItems', q."includedItems",
    'excludedItems', q."excludedItems",
    'estimatedDuration', q."estimatedDuration",
    'proposedDate', q."proposedDate"
  ),
  cu."userId",
  pu."userId",
  b."createdAt",
  b."createdAt",
  b."createdAt",
  b."createdAt"
FROM "bookings" b
JOIN "quotes" q ON q.id = b."quoteId"
JOIN "service_requests" sr ON sr.id = b."serviceRequestId"
JOIN "services" s ON s.id = sr."serviceId"
LEFT JOIN "service_offerings" so ON so.id = sr."serviceOfferingId"
JOIN "client_profiles" cu ON cu.id = b."clientId"
JOIN "providers" pu ON pu.id = b."providerId"
WHERE NOT EXISTS (
  SELECT 1 FROM "price_agreements" pa WHERE pa."quoteId" = b."quoteId"
);

UPDATE "bookings" b
SET "agreementId" = pa.id
FROM "price_agreements" pa
WHERE pa."quoteId" = b."quoteId" AND b."agreementId" IS NULL;

ALTER TABLE "bookings"
  ADD CONSTRAINT "bookings_agreementId_fkey"
  FOREIGN KEY ("agreementId") REFERENCES "price_agreements"("id") ON DELETE SET NULL ON UPDATE CASCADE;
