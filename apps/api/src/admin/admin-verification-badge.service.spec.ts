import { BadRequestException, ConflictException } from '@nestjs/common';
import { AdminVerificationBadgeService } from './admin-verification-badge.service';

function createPrismaMock() {
  const prisma: any = {
    adminVerificationBadge: {
      findUnique: jest.fn(),
      create: jest.fn(),
      updateMany: jest.fn(),
      findUniqueOrThrow: jest.fn(),
    },
    // These represent the existing verification system. The admin badge
    // service must never write to them.
    verificationRecord: {
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      findUnique: jest.fn(),
    },
    verificationDocument: { create: jest.fn(), update: jest.fn() },
    // Prove the service only touches the badge table during grant/revoke.
    user: { findUnique: jest.fn(), update: jest.fn() },
    provider: { findUnique: jest.fn(), update: jest.fn() },
  };
  prisma.$transaction = jest.fn(async (callback: (tx: any) => unknown) => callback(prisma));
  return prisma;
}

describe('AdminVerificationBadgeService', () => {
  let prisma: ReturnType<typeof createPrismaMock>;
  let auditLog: { log: jest.Mock };
  let service: AdminVerificationBadgeService;

  beforeEach(() => {
    prisma = createPrismaMock();
    auditLog = { log: jest.fn() };
    service = new AdminVerificationBadgeService(prisma, auditLog as any);
  });

  it('grants a user badge without touching the normal verification system', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 'user-1',
      firstName: 'Ada',
      lastName: 'Lovelace',
      email: 'ada@example.com',
    });
    prisma.adminVerificationBadge.findUnique.mockResolvedValue(null);
    prisma.adminVerificationBadge.create.mockResolvedValue({ id: 'badge-1', status: 'ACTIVE' });

    const badge = await service.grantUserBadge('admin-1', 'user-1', '  Trusted partner  ');

    expect(badge).toEqual({ id: 'badge-1', status: 'ACTIVE' });
    expect(prisma.adminVerificationBadge.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          targetType: 'USER',
          userId: 'user-1',
          status: 'ACTIVE',
          reason: 'Trusted partner',
          grantedById: 'admin-1',
        }),
      }),
    );

    // Audit log records who, what, and why.
    expect(auditLog.log).toHaveBeenCalledWith(
      'admin-1',
      'ADMIN_BADGE_GRANTED',
      'User',
      'user-1',
      expect.objectContaining({ targetType: 'USER', reason: 'Trusted partner' }),
    );

    // Independence: no writes to VerificationRecord, documents, or user flags.
    expect(prisma.verificationRecord.create).not.toHaveBeenCalled();
    expect(prisma.verificationRecord.update).not.toHaveBeenCalled();
    expect(prisma.verificationRecord.updateMany).not.toHaveBeenCalled();
    expect(prisma.verificationDocument.create).not.toHaveBeenCalled();
    expect(prisma.verificationDocument.update).not.toHaveBeenCalled();
    expect(prisma.user.update).not.toHaveBeenCalled();
    expect(prisma.provider.update).not.toHaveBeenCalled();
  });

  it('grants a provider badge without touching the normal verification system', async () => {
    prisma.provider.findUnique.mockResolvedValue({
      id: 'provider-1',
      userId: 'user-1',
      businessName: 'Studio One',
      user: { phoneVerified: true },
    });
    prisma.adminVerificationBadge.findUnique.mockResolvedValue(null);
    prisma.adminVerificationBadge.create.mockResolvedValue({ id: 'badge-2', status: 'ACTIVE' });

    await service.grantProviderBadge('admin-1', 'provider-1', 'Verified offline');

    expect(prisma.adminVerificationBadge.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          targetType: 'PROVIDER',
          providerId: 'provider-1',
          reason: 'Verified offline',
          grantedById: 'admin-1',
        }),
      }),
    );
    expect(prisma.verificationRecord.create).not.toHaveBeenCalled();
    expect(prisma.provider.update).not.toHaveBeenCalled();
  });

  it('rejects granting a provider badge when the owner has not verified their phone', async () => {
    prisma.provider.findUnique.mockResolvedValue({
      id: 'provider-1',
      userId: 'user-1',
      businessName: 'Studio One',
      user: { phoneVerified: false },
    });

    await expect(service.grantProviderBadge('admin-1', 'provider-1', 'Verified offline')).rejects.toBeInstanceOf(
      BadRequestException,
    );

    expect(prisma.adminVerificationBadge.create).not.toHaveBeenCalled();
    expect(auditLog.log).not.toHaveBeenCalled();
  });

  it('revokes only the admin badge and leaves normal verification untouched', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 'user-1',
      firstName: 'Ada',
      lastName: 'Lovelace',
      email: 'ada@example.com',
    });
    prisma.adminVerificationBadge.findUnique.mockResolvedValue({ id: 'badge-1', status: 'ACTIVE' });
    prisma.adminVerificationBadge.updateMany.mockResolvedValue({ count: 1 });
    prisma.adminVerificationBadge.findUniqueOrThrow.mockResolvedValue({
      id: 'badge-1',
      status: 'REVOKED',
    });

    await service.revokeUserBadge('admin-2', 'user-1', 'Policy breach');

    expect(prisma.adminVerificationBadge.updateMany).toHaveBeenCalledWith({
      where: { id: 'badge-1', status: 'ACTIVE' },
      data: expect.objectContaining({
        status: 'REVOKED',
        revocationReason: 'Policy breach',
        revokedById: 'admin-2',
      }),
    });
    expect(auditLog.log).toHaveBeenCalledWith(
      'admin-2',
      'ADMIN_BADGE_REVOKED',
      'User',
      'user-1',
      expect.objectContaining({ reason: 'Policy breach' }),
    );
    expect(prisma.verificationRecord.updateMany).not.toHaveBeenCalled();
    expect(prisma.verificationRecord.update).not.toHaveBeenCalled();
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it('rejects granting a second active badge', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 'user-1',
      firstName: 'Ada',
      lastName: 'Lovelace',
      email: 'ada@example.com',
    });
    prisma.adminVerificationBadge.findUnique.mockResolvedValue({ id: 'badge-1', status: 'ACTIVE' });

    await expect(service.grantUserBadge('admin-1', 'user-1', 'Duplicate')).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(prisma.adminVerificationBadge.create).not.toHaveBeenCalled();
    expect(auditLog.log).not.toHaveBeenCalled();
  });

  it('re-granting a revoked badge reuses the row and records the new grant', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 'user-1',
      firstName: 'Ada',
      lastName: 'Lovelace',
      email: 'ada@example.com',
    });
    prisma.adminVerificationBadge.findUnique.mockResolvedValue({ id: 'badge-1', status: 'REVOKED' });
    prisma.adminVerificationBadge.updateMany.mockResolvedValue({ count: 1 });
    prisma.adminVerificationBadge.findUniqueOrThrow.mockResolvedValue({
      id: 'badge-1',
      status: 'ACTIVE',
    });

    await service.grantUserBadge('admin-3', 'user-1', 'Reinstated');

    expect(prisma.adminVerificationBadge.updateMany).toHaveBeenCalledWith({
      where: { id: 'badge-1', status: 'REVOKED' },
      data: expect.objectContaining({
        status: 'ACTIVE',
        reason: 'Reinstated',
        grantedById: 'admin-3',
        revokedById: null,
        revokedAt: null,
      }),
    });
    expect(prisma.adminVerificationBadge.create).not.toHaveBeenCalled();
    expect(prisma.verificationRecord.updateMany).not.toHaveBeenCalled();
  });

  it('refuses to revoke a badge that is not active', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 'user-1',
      firstName: 'Ada',
      lastName: 'Lovelace',
      email: 'ada@example.com',
    });
    prisma.adminVerificationBadge.findUnique.mockResolvedValue({ id: 'badge-1', status: 'REVOKED' });

    await expect(service.revokeUserBadge('admin-2', 'user-1', 'Nope')).rejects.toMatchObject({
      status: 400,
    });
    expect(prisma.adminVerificationBadge.updateMany).not.toHaveBeenCalled();
    expect(auditLog.log).not.toHaveBeenCalled();
  });
});
