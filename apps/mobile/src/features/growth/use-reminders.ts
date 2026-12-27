import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useToast } from '@/src/components/ui/Toast';
import { growthApi } from '@/src/services/api/endpoints/growth';
import { toApiError } from '@/src/services/api/errors';
import { useAuthStore } from '@/src/stores/auth.store';

export const REMINDERS = ['home-reminders'] as const;

export function useReminders() {
  const signedIn = useAuthStore((state) => state.status === 'authenticated');
  return useQuery({ queryKey: REMINDERS, queryFn: growthApi.reminders, enabled: signedIn });
}

export function useReminderChange<T>(change: (value: T) => Promise<unknown>) {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  return useMutation({
    mutationFn: change,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: REMINDERS }),
    onError: (error) => showToast(toApiError(error).message, 'error'),
  });
}
