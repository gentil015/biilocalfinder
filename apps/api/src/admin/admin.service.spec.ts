import { AdminService } from './admin.service';

it('counts how far the chats of the chosen period came', async () => {
  const counts = { chats: 10, quotes: 6, bookings: 4, completed: 3, confirmedLater: 1 };
  const prisma = { $queryRaw: jest.fn().mockResolvedValue([counts]) };
  const admin = new AdminService(prisma as any, {} as any, {} as any, {} as any);
  expect(await admin.chatJourney({ days: '7' })).toEqual({ days: 7, ...counts });
  const [sql, since] = prisma.$queryRaw.mock.calls[0];
  expect(Math.round((Date.now() - since.getTime()) / 86_400_000)).toBe(7);
  // Only chats that belong to a request; jobs confirmed later stay apart.
  expect(sql.join('?')).toMatch(/"serviceRequestId" IS NOT NULL[\s\S]*FROM messages/);
  expect((await admin.chatJourney({})).days).toBe(30);
});
