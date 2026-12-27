import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { Check, Plus } from '@/src/components/icons';
import { Button } from '@/src/components/ui/Button';
import { useToast } from '@/src/components/ui/Toast';
import { queryKeys, useFavorites } from '@/src/hooks/queries';
import { useI18n } from '@/src/i18n';
import { discoveryApi } from '@/src/services/api/endpoints/discovery';
import { toApiError } from '@/src/services/api/errors';
import { useAuthStore } from '@/src/stores/auth.store';

/** Following is the same as saving a provider; it also brings a message when they show new work. */
export function FollowButton({ providerId, name }: { providerId: string; name: string }) {
  const { t } = useI18n();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const status = useAuthStore((state) => state.status);
  const favorites = useFavorites();
  const following = Boolean(favorites.data?.some((item) => item.id === providerId));
  const toggle = useMutation({
    mutationFn: async () => {
      if (following) await discoveryApi.removeFavorite(providerId);
      else await discoveryApi.addFavorite(providerId);
    },
    onSuccess: () => {
      if (!following) showToast(t('follow.on', { provider: name }), 'success');
      return queryClient.invalidateQueries({ queryKey: queryKeys.favorites });
    },
    onError: (error) => showToast(toApiError(error).message, 'error'),
  });
  return (
    <Button
      label={t(following ? 'follow.following' : 'follow.follow')}
      icon={following ? <Check size={17} /> : <Plus size={17} />}
      size="sm"
      variant={following ? 'secondary' : 'primary'}
      loading={toggle.isPending}
      onPress={() =>
        status === 'authenticated' ? toggle.mutate() : router.push({ pathname: '/login', params: { redirect: `/provider/${providerId}` } })
      }
    />
  );
}
