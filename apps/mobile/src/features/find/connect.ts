import {
  parityCustomerApi,
  type AssistLanguage,
  type BookingAssistFields,
} from '@/src/services/api/endpoints/parity-customer';
import type { FindForMeResult } from '@/src/services/api/endpoints/discovery';

const DESCRIPTION_MAX = 2000;
const HISTORY_MAX = 9;

export type RequestParams = Record<string, string>;

// A guest's request, kept while they sign in. It stays out of the link because
// text such as "50% & more" does not survive being passed through the login
// screen's own link.
let draft: RequestParams = {};
export const keepDraft = (params: RequestParams) => {
  draft = params;
};
export const readDraft = () => draft;

const isAmount = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value) && value >= 0;

/**
 * The request the client's own words already describe. Every message counts,
 * so a refinement ("cheaper") never replaces the actual job.
 */
export function requestFromSearch(result: FindForMeResult, said: string[]): RequestParams {
  const params: RequestParams = {};
  const description = said.join('. ').slice(0, DESCRIPTION_MAX);
  const place = result.criteria.find((chip) => chip.key === 'location')?.value;
  if (result.serviceId) params.serviceId = result.serviceId;
  if (description) params.description = description;
  if (place) params.locationLabel = place;
  if (isAmount(result.filters.minPrice)) params.budgetMin = String(result.filters.minPrice);
  if (isAmount(result.filters.maxPrice)) params.budgetMax = String(result.filters.maxPrice);
  return params;
}

/**
 * "Connect me": turn the conversation into a request to one provider, for the
 * client to check. Nothing is sent from here. Without an account, or if the AI
 * is unavailable, the client's own words are used as they are.
 */
export async function prepareRequest(input: {
  providerId: string;
  result: FindForMeResult;
  said: string[];
  language: AssistLanguage;
  signedIn: boolean;
}): Promise<RequestParams> {
  const { result, said } = input;
  const params: RequestParams = { ...requestFromSearch(result, said), providerId: input.providerId, prepared: '1' };
  if (!input.signedIn) return params;

  let fields: BookingAssistFields;
  try {
    ({ fields } = await parityCustomerApi.suggestBooking({
      message: said.at(-1) ?? '',
      history: said.slice(0, -1).slice(-HISTORY_MAX).map((text) => ({ role: 'user' as const, text })),
      language: input.language,
      serviceId: result.serviceId,
      consentToProcess: true,
    }));
  } catch {
    // Keep the client's own words; the form asks for whatever is missing.
    return params;
  }

  const description = [fields.description, fields.additionalNotes].filter(Boolean).join('\n').slice(0, DESCRIPTION_MAX);
  if (description) params.description = description;
  if (!params.serviceId && fields.serviceId) params.serviceId = fields.serviceId;
  if (fields.preferredDate) params.preferredDate = fields.preferredDate;
  if (fields.preferredTime) params.preferredTime = fields.preferredTime;
  if (isAmount(fields.budgetMin) || isAmount(fields.budgetMax)) {
    delete params.budgetMin;
    delete params.budgetMax;
    if (isAmount(fields.budgetMin)) params.budgetMin = String(fields.budgetMin);
    if (isAmount(fields.budgetMax)) params.budgetMax = String(fields.budgetMax);
  }
  return params;
}
