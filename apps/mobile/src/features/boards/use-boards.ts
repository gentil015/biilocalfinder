import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useToast } from '@/src/components/ui/Toast';
import { boardsApi } from '@/src/services/api/endpoints/boards';
import { toApiError } from '@/src/services/api/errors';
import { useAuthStore } from '@/src/stores/auth.store';

export const BOARDS = ['boards'] as const;

export function useBoards(imageId?: string, enabled = true) {
  const signedIn = useAuthStore((state) => state.status === 'authenticated');
  return useQuery({ queryKey: [...BOARDS, 'list', imageId ?? null], queryFn: () => boardsApi.list(imageId), enabled: enabled && signedIn });
}

export function useBoard(id: string) {
  return useQuery({ queryKey: [...BOARDS, 'one', id], queryFn: () => boardsApi.one(id), enabled: Boolean(id) });
}

/** Any change to a board; the lists, the board and the hearts then load again. */
export function useBoardChange<T = unknown>(change: (value: T) => Promise<unknown>) {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  return useMutation({
    mutationFn: change,
    onSuccess: () => Promise.all([queryClient.invalidateQueries({ queryKey: BOARDS }), queryClient.invalidateQueries({ queryKey: ['ideas'] })]),
    onError: (error) => showToast(toApiError(error).message, 'error'),
  });
}
