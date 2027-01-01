import type { Prisma } from '@prisma/client';

/** Ends connections at once: without keys an assistant sees nothing more. */
export async function endAssistants(db: Prisma.TransactionClient, which: { userId: string; id?: string }) {
  if (!which.id) await db.assistantCode.deleteMany({ where: { userId: which.userId } });
  const { count } = await db.assistantConnection.updateMany({ where: { ...which, endedAt: null }, data: { endedAt: new Date() } });
  await db.assistantToken.deleteMany({ where: { connection: which } });
  return count;
}
