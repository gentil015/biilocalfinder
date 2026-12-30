import type { Prisma } from '@prisma/client';

/** The first visit that is booked and not finished. */
export const NEXT_VISIT = {
  where: { status: { in: ['CONFIRMED', 'IN_PROGRESS'] } },
  orderBy: { scheduledAt: 'asc' },
  take: 1,
  select: { id: true, scheduledAt: true },
} satisfies Prisma.RegularBooking$visitsArgs;

/** `nextAt`: the booked visit if there is one, else the next that will be booked. */
export function withNextVisit<T extends { nextAt: Date; visits: { id: string; scheduledAt: Date | null }[] }>({ visits, ...regular }: T) {
  return { ...regular, nextAt: visits[0]?.scheduledAt ?? regular.nextAt, nextBookingId: visits[0]?.id ?? null };
}
