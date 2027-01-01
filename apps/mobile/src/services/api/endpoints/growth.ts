import { apiRequest, toQueryString } from '../client';

export const EVERY_MONTHS = [1, 3, 6, 12] as const;
export type EveryMonths = (typeof EVERY_MONTHS)[number];

export interface HomeReminder {
  id: string;
  title: string;
  everyMonths: EveryMonths;
  nextAt: string;
  serviceId: string | null;
  provider: { id: string; businessName: string } | null;
}

export type GoalStep = 'reply' | 'hours' | 'price' | 'photo' | 'work' | 'city' | 'photos';
export interface ProviderWeek {
  /** Different people who looked, this week and the week before. */
  people: number;
  before: number;
  goal: { step: GoalStep; left: number; total: number } | null;
}

export interface Invites {
  disabled?: boolean;
  code: string | null;
  link: string | null;
  total: number;
  booked: number;
}

/** A business on Google Maps that is not on our platform. Google does not let us keep it: show it, never store it. */
export interface GoogleBusiness {
  id: string;
  name: string;
  address: string;
  url: string;
}

export interface GoogleBusinessSearch {
  q?: string;
  serviceId?: string;
  categoryId?: string;
  lat?: number;
  lng?: number;
}

export const growthApi = {
  /** The place is rounded to about a kilometre: enough to find who is near. */
  googleBusinesses: ({ lat, lng, ...search }: GoogleBusinessSearch) =>
    apiRequest<{ items: GoogleBusiness[]; mapsUrl?: string | null }>(
      `/search/google-businesses${toQueryString({ ...search, ...(lat != null && lng != null ? { lat: lat.toFixed(2), lng: lng.toFixed(2) } : {}) })}`,
    ),
  findSomeone: (data: { need: string; place: string; phone: string; googlePlaceId?: string }) =>
    apiRequest('/find-someone', { method: 'POST', body: JSON.stringify(data) }),
  reminders: () => apiRequest<HomeReminder[]>('/home-reminders'),
  addReminder: (reminder: { title: string; everyMonths: EveryMonths; bookingId?: string }) =>
    apiRequest<{ id: string }>('/home-reminders', { method: 'POST', body: JSON.stringify(reminder) }),
  changeReminder: (id: string, everyMonths: EveryMonths) =>
    apiRequest(`/home-reminders/${id}`, { method: 'PATCH', body: JSON.stringify({ everyMonths }) }),
  removeReminder: (id: string) => apiRequest(`/home-reminders/${id}`, { method: 'DELETE' }),
  week: () => apiRequest<ProviderWeek>('/weekly-goal'),
  /** Makes the code the first time. */
  invites: async (): Promise<Invites> => {
    await apiRequest('/referrals/me/code', { method: 'POST' });
    return apiRequest<Invites>('/referrals/me/stats');
  },
  /** Fails for an unknown code, one's own code, or an account older than a week. */
  useCode: async (code: string) => {
    const result = await apiRequest<{ ok?: boolean }>('/referrals/track', { method: 'POST', body: JSON.stringify({ code: code.trim() }) });
    if (!result.ok) throw new Error('This code does not work.');
  },
};
