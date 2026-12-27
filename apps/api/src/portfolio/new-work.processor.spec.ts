import { NewWorkProcessor } from './new-work.processor';

it('tells each follower once a day, and never twice about one job', async () => {
  const job = (id: string) => ({ id, title: 'Garden wedding', provider: { id: 'p', userId: 'owner', businessName: 'Ineza' } });
  const prisma: any = {
    portfolio: { findMany: jest.fn().mockResolvedValue([job('1'), job('2'), job('3')]), updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
    favorite: { findMany: jest.fn().mockResolvedValue([{ userId: 'fan' }]) },
  };
  prisma.portfolio.updateMany.mockResolvedValueOnce({ count: 0 });
  const notifications: any = { notifyMany: jest.fn() };
  const processor = new NewWorkProcessor(prisma, notifications, { register: jest.fn() } as any);
  const now = new Date('2027-01-10T10:00:00Z');
  expect(await processor.run(now)).toBe(2);
  const { where } = prisma.portfolio.findMany.mock.calls[0][0];
  expect(where.images.none.createdAt.gt).toEqual(new Date('2027-01-10T09:30:00Z'));
  expect(where.provider.onboardingStep).toBe('COMPLETED');
  expect(prisma.favorite.findMany.mock.calls[0][0].where.userId).toEqual({ not: 'owner' });
  // The same key: the outbox keeps only the first.
  expect(new Set(notifications.notifyMany.mock.calls.map(([[sent]]: any) => sent.eventKey)).size).toBe(1);
});
