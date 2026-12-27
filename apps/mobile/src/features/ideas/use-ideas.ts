import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useToast } from '@/src/components/ui/Toast';
import { ideasApi, type Idea } from '@/src/services/api/endpoints/ideas';
import { toApiError } from '@/src/services/api/errors';
import { useAuthStore } from '@/src/stores/auth.store';

const ALL = ['ideas'] as const;
const SAVED = ['ideas', 'saved'] as const;
/** With fewer photos than this the home page would look empty, so it shows none. */
export const ENOUGH_IDEAS = 6;

export function useIdeas(category?: string) {
  return useInfiniteQuery({
    queryKey: [...ALL, 'list', category ?? null],
    queryFn: ({ pageParam }) => ideasApi.list({ category, page: pageParam }),
    initialPageParam: 1,
    getNextPageParam: ({ page, limit, total }) => (page * limit < total ? page + 1 : undefined),
  });
}

export function useHomeIdeas() {
  return useQuery({ queryKey: [...ALL, 'home'], queryFn: () => ideasApi.list({ limit: 8 }) });
}

export function useSavedIdeas(enabled = true) {
  const signedIn = useAuthStore((state) => state.status === 'authenticated');
  return useQuery({ queryKey: SAVED, queryFn: ideasApi.saved, enabled: enabled && signedIn });
}

export function useIdea(id: string) {
  return useQuery({ queryKey: [...ALL, 'one', id], queryFn: () => ideasApi.one(id), enabled: Boolean(id) });
}

/** Marks one photo as saved or not, wherever it is in loaded data. */
export function markSaved<T>(data: T, id: string, saved: boolean): T {
  if (Array.isArray(data)) return data.map((item) => markSaved(item, id, saved)) as T;
  if (!data || typeof data !== 'object') return data;
  const next = Object.fromEntries(Object.entries(data).map(([key, value]) => [key, markSaved(value, id, saved)]));
  return ('saved' in next && next.id === id ? { ...next, saved } : next) as T;
}

/** The heart: fills at once, and goes back if the phone is offline. */
export function useSaveIdea() {
  const queryClient = useQueryClient();
  const router = useRouter();
  const { showToast } = useToast();
  const status = useAuthStore((state) => state.status);
  const mark = (id: string, saved: boolean) => queryClient.setQueriesData({ queryKey: ALL }, (data: unknown) => markSaved(data, id, saved));
  const save = useMutation({
    mutationFn: ({ id, saved }: { id: string; saved: boolean }) => ideasApi.setSaved(id, saved),
    onMutate: ({ id, saved }) => mark(id, saved),
    onError: (error, { id, saved }) => {
      mark(id, !saved);
      showToast(toApiError(error).message, 'error');
    },
    // A photo that is not saved any more also leaves the albums.
    onSuccess: () => Promise.all([queryClient.invalidateQueries({ queryKey: SAVED }), queryClient.invalidateQueries({ queryKey: ['boards'] })]),
  });
  return (idea: Pick<Idea, 'id' | 'saved'>) => {
    if (status === 'loading') return;
    if (status !== 'authenticated') router.push({ pathname: '/login', params: { redirect: `/idea/${idea.id}` } });
    else save.mutate({ id: idea.id, saved: !idea.saved });
  };
}
