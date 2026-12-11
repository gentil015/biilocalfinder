import { apiRequest } from '../client';
import type { NotificationItem, NotificationPreference, NotificationSettings } from '@/src/types/api';

export interface NotificationQuery {
  limit?: number;
  category?: string;
  unreadOnly?: boolean;
  archived?: boolean;
  remindersOnly?: boolean;
}

export const notificationsApi = {
  list: (page = 1, query: NotificationQuery = {}) => {
    const params = new URLSearchParams({ page: String(page) });
    if (query.limit) params.set('limit', String(query.limit));
    if (query.category) params.set('category', query.category);
    if (query.unreadOnly) params.set('unreadOnly', 'true');
    if (query.archived) params.set('archived', 'true');
    if (query.remindersOnly) params.set('remindersOnly', 'true');
    return apiRequest<{ items: NotificationItem[]; total: number; unreadCount: number; page: number; limit: number }>(
      `/notifications?${params.toString()}`,
    );
  },
  markRead: (id: string) => apiRequest<NotificationItem>(`/notifications/${id}/read`, { method: 'PATCH' }),
  trackClick: (id: string) => apiRequest<NotificationItem>(`/notifications/${id}/click`, { method: 'POST' }),
  markAllRead: () => apiRequest<{ success: boolean }>('/notifications/read-all', { method: 'PATCH' }),
  archive: (id: string) => apiRequest<NotificationItem>(`/notifications/${id}/archive`, { method: 'PATCH' }),
  remove: (id: string) => apiRequest<{ success: boolean }>(`/notifications/${id}`, { method: 'DELETE' }),
  preferences: () => apiRequest<NotificationPreference[]>('/notifications/preferences'),
  updatePreference: (dto: Partial<NotificationPreference> & { category: string }) =>
    apiRequest<NotificationPreference[]>('/notifications/preferences', {
      method: 'PATCH',
      body: JSON.stringify(dto),
    }),
  settings: () => apiRequest<NotificationSettings>('/notifications/settings'),
  updateSettings: (dto: Partial<NotificationSettings>) =>
    apiRequest<NotificationSettings>('/notifications/settings', {
      method: 'PATCH',
      body: JSON.stringify(dto),
    }),
  registerExpoPush: (token: string, deviceName?: string) =>
    apiRequest<{ id: string; token: string }>('/notifications/expo-push-subscriptions', {
      method: 'POST',
      body: JSON.stringify({ token, ...(deviceName ? { deviceName } : {}) }),
    }),
  removeExpoPush: (token: string) =>
    apiRequest<{ success: boolean }>('/notifications/expo-push-subscriptions', {
      method: 'DELETE',
      body: JSON.stringify({ token }),
    }),
};
