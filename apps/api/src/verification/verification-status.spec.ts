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

  it('verifies an identity record without any phone check', () => {
    const state = computeProviderVerification([identityRecord], { now });

    expect(state.status).toBe(VerificationStatus.VERIFIED);
    expect(state.identityVerified).toBe(true);
  });

  it('stays pending while identity is awaiting review', () => {
    const state = computeProviderVerification(
      [{ ...identityRecord, status: VerificationStatus.PENDING }],
      { now },
    );

    expect(state.status).toBe(VerificationStatus.PENDING);
  });
});
