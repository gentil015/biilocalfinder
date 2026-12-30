import type { HireCheck, ServiceRequestStatus } from '@prisma/client';

/** Requests without a booking. Once one is booked, the question is over. */
export const NOT_BOOKED = ['OPEN', 'QUOTED', 'NEGOTIATING'] as const satisfies readonly ServiceRequestStatus[];

/** What this person sees about "did you hire this provider?" in the chat now. */
export function hireQuestion(
  check: Pick<HireCheck, 'status' | 'price' | 'currency' | 'doneOn'> | null,
  requestStatus: ServiceRequestStatus | undefined,
  side: 'CLIENT' | 'PROVIDER',
) {
  if (!check || !(NOT_BOOKED as readonly unknown[]).includes(requestStatus)) return null;
  if (check.status === 'ASKED') return side === 'CLIENT' ? { step: 'ASK' as const } : null;
  if (check.status !== 'YES') return null;
  const { price, currency, doneOn } = check;
  return { step: side === 'CLIENT' ? ('WAIT' as const) : ('CONFIRM' as const), price, currency, doneOn };
}
