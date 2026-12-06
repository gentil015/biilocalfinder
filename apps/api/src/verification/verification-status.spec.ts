import { VerificationStatus, VerificationType } from '@prisma/client';
import { computeProviderVerification } from './verification-status';
import type { RecordLike } from './verification-status';

describe('computeProviderVerification', () => {
  const now = new Date('2026-12-06T12:00:00.000Z');
  const identityRecord: RecordLike = {
    type: VerificationType.IDENTITY,
    status: VerificationStatus.VERIFIED,
    expiresAt: null,
    updatedAt: now,
  };

  it('keeps ordinary identity verification pending until the phone is verified', () => {
    const state = computeProviderVerification([identityRecord], { phoneVerified: false, now });

    expect(state.status).toBe(VerificationStatus.PENDING);
  });

  it('honors an explicit admin phone override for a live identity record', () => {
    const state = computeProviderVerification(
      [{ ...identityRecord, phoneVerificationOverride: true }],
      { phoneVerified: false, now },
    );

    expect(state.status).toBe(VerificationStatus.VERIFIED);
  });
});