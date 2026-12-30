import type { Prisma } from '@prisma/client';

/**
 * The price and booking cards in a chat show live status. Open chats ask every
 * few seconds for messages that changed, so marking the cards as changed is
 * enough for both sides to see a declined price or a started job.
 */
export function refreshChatCards(db: Pick<Prisma.TransactionClient, 'message'>, requestId: string) {
  return db.message.updateMany({
    where: { conversation: { serviceRequestId: requestId }, kind: { not: 'TEXT' } },
    data: { updatedAt: new Date() },
  });
}
