ALTER TABLE "service_request_provider_matches"
  ADD COLUMN "declinedAt" TIMESTAMP(3);

CREATE INDEX "service_request_provider_matches_providerId_declinedAt_idx"
  ON "service_request_provider_matches" ("providerId", "declinedAt");
