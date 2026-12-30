import { apiRequest } from '../client';

export interface GuidePrice {
  serviceId: string;
  name: string;
  category: { slug: string; name: string };
  unit: 'JOB' | 'HOUR' | 'DAY' | 'MONTH' | 'PERSON';
  low: number;
  high: number;
  currency: string;
  withoutParts: boolean;
  checkedAt: string;
}

/** The prices our team checked and published. */
export const priceGuideApi = { published: () => apiRequest<GuidePrice[]>('/price-guide') };
