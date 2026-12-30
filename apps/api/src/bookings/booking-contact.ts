import type { Prisma, PrismaClient } from '@prisma/client';

/** A price was accepted and the job was not cancelled. */
export const BOOKING_CONTACT_VISIBLE_STATUSES = [
  'ACCEPTED',
  'CONFIRMED',
  'IN_PROGRESS',
  'COMPLETED',
] as const;
/** The same, for a job that is still to be done. */
export const OPEN_JOB_STATUSES = ['ACCEPTED', 'CONFIRMED', 'IN_PROGRESS'] as const;

export function bookingAllowsContact(status: string | null | undefined): boolean {
  return !!status && (BOOKING_CONTACT_VISIBLE_STATUSES as readonly string[]).includes(status);
}

/**
 * The only way a client and a provider get each other's phone number and email:
 * through a job whose price was accepted. `job` must name that job, so an old
 * job never opens the number for a new one.
 */
export async function contactThroughJob(
  db: Pick<PrismaClient, 'booking'>,
  job: Prisma.BookingWhereInput,
  viewer: 'CLIENT' | 'PROVIDER',
): Promise<{ phone: string | null; email: string | null } | null> {
  const booking = await db.booking.findFirst({
    where: { AND: [job, { status: { in: [...BOOKING_CONTACT_VISIBLE_STATUSES] } }] },
    select: {
      client: { select: { user: { select: { phone: true, email: true } } } },
      provider: { select: { phone: true, user: { select: { phone: true, email: true } } } },
    },
  });
  if (!booking) return null;
  const { client, provider } = booking;
  return viewer === 'CLIENT'
    ? { phone: provider.phone ?? provider.user.phone ?? null, email: provider.user.email ?? null }
    : { phone: client.user.phone ?? null, email: client.user.email ?? null };
}
