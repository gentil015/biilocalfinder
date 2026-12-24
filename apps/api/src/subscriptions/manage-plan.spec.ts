import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ManagePlanDto } from './dto/manage-plan.dto';
import { SubscriptionsService } from './subscriptions.service';

const errors = async (body: object) => (await validate(plainToInstance(ManagePlanDto, body))).map((e) => e.property);

describe('editing a plan', () => {
  const prisma = {
    subscriptionPlan: { findUnique: jest.fn(), update: jest.fn(), updateMany: jest.fn() },
    planEntitlement: { upsert: jest.fn() },
  };
  const audit = { log: jest.fn() };
  const service = new SubscriptionsService(prisma as never, {} as never, audit as never, {} as never);

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.subscriptionPlan.findUnique.mockResolvedValue({ id: 'p', price: 3000, isDefault: false });
    prisma.subscriptionPlan.update.mockResolvedValue({ id: 'p' });
  });

  it('saves a new price and records the old one', async () => {
    await service.updatePlan('admin', 'p', { price: 3500 });
    expect(prisma.subscriptionPlan.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ price: 3500 }) }),
    );
    expect(audit.log).toHaveBeenCalledWith('admin', 'SUBSCRIPTION_PLAN_UPDATED', 'SubscriptionPlan', 'p', { price: 3500, previousPrice: 3000 });
    expect(prisma.planEntitlement.upsert).not.toHaveBeenCalled();
  });

  it('removes a limit when it is null', async () => {
    await service.updatePlan('admin', 'p', { maxServices: null });
    expect(prisma.planEntitlement.upsert).toHaveBeenCalledWith(
      expect.objectContaining({ update: { numericValue: null, enabled: false } }),
    );
  });

  it('keeps Free free and paid plans paid', async () => {
    await expect(service.updatePlan('admin', 'p', { price: 0 })).rejects.toThrow('above 0');
    prisma.subscriptionPlan.findUnique.mockResolvedValue({ id: 'f', price: 0, isDefault: true });
    await expect(service.updatePlan('admin', 'f', { price: 500 })).rejects.toThrow('stay free');
  });

  it('refuses prices that cannot be right', async () => {
    expect(await errors({ price: 3500, maxServices: null })).toEqual([]);
    for (const price of [null, -1, 12.5, 30_000_000, '3000']) expect(await errors({ price })).toEqual(['price']);
  });
});
