import { Prisma } from '@prisma/client';

/** Every kind of work has one general service, for a provider who has not chosen exact ones yet. */
export const GENERAL_SERVICE = 'general';

type Services = { service: { findMany(args: { where: Prisma.ServiceWhereInput; select: { id: true } }): PromiseLike<{ id: string }[]> } };

/**
 * These services, and the ones that stand for the same work: "Plumbing
 * (general)" goes with every plumbing service, both ways. A general plumber
 * gets the job "Leak fixing", and a client who asks for any plumbing reaches
 * every plumber.
 */
export async function sameWork(db: Services, serviceIds: string[]): Promise<string[]> {
  if (!serviceIds.length) return [];
  const some = { id: { in: serviceIds } };
  const others = await db.service.findMany({
    where: {
      OR: [
        { slug: GENERAL_SERVICE, category: { services: { some } } },
        { category: { services: { some: { ...some, slug: GENERAL_SERVICE } } } },
      ],
    },
    select: { id: true },
  });
  return [...new Set([...serviceIds, ...others.map(({ id }) => id)])];
}
