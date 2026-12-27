import { apiRequest, toQueryString } from '../client';
import type { Idea } from './ideas';

/** Saved photos under a name, such as "My wedding". The app calls it an album. */
export interface Board {
  id: string;
  name: string;
  count: number;
  covers: string[];
  shared: boolean;
  /** Only when asked for one photo: is it on this board? */
  has?: boolean;
}

export interface BoardDetail {
  id: string;
  name: string;
  link: string | null;
  items: Idea[];
}

export const boardsApi = {
  list: (imageId?: string) => apiRequest<Board[]>(`/boards${toQueryString({ imageId })}`),
  one: (id: string) => apiRequest<BoardDetail>(`/boards/${id}`),
  create: (name: string) => apiRequest<{ id: string; name: string }>('/boards', { method: 'POST', body: JSON.stringify({ name }) }),
  rename: (id: string, name: string) => apiRequest(`/boards/${id}`, { method: 'PATCH', body: JSON.stringify({ name }) }),
  remove: (id: string) => apiRequest(`/boards/${id}`, { method: 'DELETE' }),
  setPhoto: (id: string, imageId: string, has: boolean) =>
    apiRequest<{ has: boolean }>(`/boards/${id}/photos/${imageId}`, { method: has ? 'POST' : 'DELETE' }),
  share: (id: string) => apiRequest<{ link: string }>(`/boards/${id}/share`, { method: 'POST' }),
  stopSharing: (id: string) => apiRequest(`/boards/${id}/share`, { method: 'DELETE' }),
};
