import type { TranslationKey } from '@/src/i18n';
import type { DisputeCategory } from '@/src/services/api/endpoints/parity-customer';

export const PROBLEM_LABEL: Record<DisputeCategory, TranslationKey> = {
  SERVICE_NOT_AS_DESCRIBED: 'core.problemNotAgreed',
  NO_SHOW: 'core.problemNoShow',
  DAMAGE_OR_LOSS: 'core.problemDamage',
  UNPROFESSIONAL_CONDUCT: 'core.problemBehaviour',
  PAYMENT_DISAGREEMENT: 'core.problemPayment',
  OTHER: 'core.problemOther',
};

export const problemLabel = (category: string): TranslationKey =>
  PROBLEM_LABEL[category as DisputeCategory] ?? 'core.problemOther';

export function problemStatus(status: string): { label: TranslationKey; tone: 'warning' | 'success' | 'neutral'; open: boolean } {
  if (status === 'RESOLVED') return { label: 'core.statusSolved', tone: 'success', open: false };
  if (status === 'REJECTED') return { label: 'core.statusRefused', tone: 'neutral', open: false };
  return { label: 'core.statusLooking', tone: 'warning', open: true };
}

const MAX_REASON = 200;

/** One answer from the person; the server keeps a short title and the full text. */
export function splitProblem(text: string): { reason: string; details?: string } {
  const full = text.trim();
  if (full.length <= MAX_REASON) return { reason: full };
  return { reason: `${full.slice(0, MAX_REASON - 1).trimEnd()}…`, details: full };
}
