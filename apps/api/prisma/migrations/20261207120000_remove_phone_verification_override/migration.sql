-- Phone numbers are optional profile details now; there is no phone
-- verification flow. Drop the admin override that only existed to bypass it
-- and discard any pending phone codes.
DELETE FROM "contact_verification_codes" WHERE "channel" = 'PHONE';

ALTER TABLE "verification_records"
DROP COLUMN IF EXISTS "phoneVerificationOverride";

-- Providers whose only remaining blocker was an unverified phone should now
-- show their real badge state immediately instead of waiting for the next
-- document review. Re-derive the denormalized columns for providers with a
-- live identity record. A suspended record still wins, exactly as the runtime
-- rule does (verification/verification-status.ts).
UPDATE "providers" p
SET
  "verificationStatus" = 'VERIFIED',
  "identityVerified" = true,
  "businessVerified" = EXISTS (
    SELECT 1 FROM "verification_records" r
    WHERE r."providerId" = p."id"
      AND r."type" = 'BUSINESS'
      AND r."status" = 'VERIFIED'
      AND (r."expiresAt" IS NULL OR r."expiresAt" > now())
  ),
  "verificationExpiresAt" = (
    SELECT MIN(r."expiresAt") FROM "verification_records" r
    WHERE r."providerId" = p."id"
      AND r."type" IN ('IDENTITY', 'BUSINESS')
      AND r."status" = 'VERIFIED'
      AND (r."expiresAt" IS NULL OR r."expiresAt" > now())
  )
WHERE EXISTS (
    SELECT 1 FROM "verification_records" r
    WHERE r."providerId" = p."id"
      AND r."type" = 'IDENTITY'
      AND r."status" = 'VERIFIED'
      AND (r."expiresAt" IS NULL OR r."expiresAt" > now())
  )
  AND NOT EXISTS (
    SELECT 1 FROM "verification_records" r
    WHERE r."providerId" = p."id"
      AND r."type" IN ('IDENTITY', 'BUSINESS')
      AND r."status" = 'SUSPENDED'
  );
