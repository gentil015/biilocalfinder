import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useToast } from '@/src/components/ui/Toast';
import { useI18n } from '@/src/i18n';
import { plansApi, type Plan, type PlanItem } from '@/src/services/api/endpoints/plans';
import { toApiError } from '@/src/services/api/errors';
import { formatMoney } from '@/src/utils/format';

export const PLANS = ['plans'] as const;
const one = (id: string) => [...PLANS, 'one', id] as const;

export const usePlans = (enabled = true) => useQuery({ queryKey: [...PLANS, 'list'], queryFn: plansApi.list, enabled });
// Prices and bookings arrive while the page is closed, so an old copy is never enough.
export const usePlan = (id: string) => useQuery({ queryKey: one(id), queryFn: () => plansApi.one(id), enabled: Boolean(id), staleTime: 0 });

/** Any change to one event. The API answers with the whole event, so it shows at once. */
export function usePlanChange<T>(id: string, change: (value: T) => Promise<Plan>) {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  return useMutation({
    mutationFn: change,
    onSuccess: (plan) => {
      queryClient.setQueryData(one(id), plan);
      return queryClient.invalidateQueries({ queryKey: [...PLANS, 'list'] });
    },
    onError: (error) => showToast(toApiError(error).message, 'error'),
  });
}

/** The words for an event and its parts. */
export function usePlanWords() {
  const { t, date } = useI18n();
  const day = (value: string | null, options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long', year: 'numeric' }) =>
    value ? date(`${value}T00:00:00`, options) : '';
  const thing = (item: Pick<PlanItem, 'key' | 'name'>) => (item.key ? t(`plans.thing.${item.key}`) : item.name ?? '');
  return {
    day,
    thing,
    facts: (plan: { date: string | null; guests: number | null; place: string | null }) =>
      [day(plan.date), plan.guests ? t('plans.guestsShort', { count: plan.guests }) : '', plan.place].filter(Boolean).join(' · '),
    agreed: (plan: Pick<Plan, 'agreed'>) => plan.agreed.map(({ amount, currency }) => formatMoney(amount, currency)).join(' + '),
    state: (item: PlanItem) => {
      if (item.state === 'booked') {
        return [item.providerName, item.price == null ? '' : formatMoney(item.price, item.currency ?? 'RWF')].filter(Boolean).join(' · ');
      }
      if (item.state === 'prices') return t('plans.statePrices', { count: item.prices ?? 0 });
      if (item.state === 'asked') return t('plans.stateAsked');
      if (item.state === 'done') return t('plans.stateDone');
      if (!item.key) return '';
      return t(item.category ? 'plans.stateOpen' : 'plans.stateNobody');
    },
  };
}

/** Whole days from today; null for no day, or one that has passed. */
export function daysLeft(date: string | null, now = new Date()): number | null {
  if (!date) return null;
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const days = Math.round((Date.parse(`${date}T00:00:00Z`) - today) / 86_400_000);
  return days >= 0 ? days : null;
}
