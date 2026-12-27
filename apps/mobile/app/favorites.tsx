import { useI18n } from '@/src/i18n';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Heart } from '@/src/components/icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { AppScreenHeader } from '@/src/components/ui/AppScreenHeader';
import { ProviderCard } from '@/src/components/domain/ProviderCard';
import { Notice, type NoticeTone } from '@/src/components/ui/Notice';
import { Screen } from '@/src/components/ui/Screen';
import { ListSkeleton } from '@/src/components/ui/Skeleton';
import { EmptyState, ErrorState } from '@/src/components/ui/States';
import { queryKeys, useFavorites } from '@/src/hooks/queries';
import { discoveryApi } from '@/src/services/api/endpoints/discovery';
import { toApiError } from '@/src/services/api/errors';
import { useTheme } from '@/src/theme/ThemeProvider';
import { spacing } from '@/src/theme/metrics';

export default function FavoritesScreen() {
  const { t } = useI18n();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors } = useTheme();
  const favorites = useFavorites();
  const [notice, setNotice] = useState<{ message: string; tone: NoticeTone } | null>(null);
  const removeFavorite = useMutation({
    mutationFn: (providerId: string) =>
      discoveryApi.removeFavorite(providerId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.favorites });
      setNotice(null);
    },
    onError: (error) => setNotice({ message: toApiError(error).message, tone: 'error' }),
  });

  return (
    <Screen contentStyle={{ gap: spacing.lg }}>
      <AppScreenHeader
        title={t('follow.title')}
        subtitle={t('follow.subtitle')}
      />
      {notice ? <Notice message={notice.message} tone={notice.tone} /> : null}
      {favorites.isError ? (
        <ErrorState message={t("ui.favorites-could-not-be-loaded")} onRetry={() => void favorites.refetch()} />
      ) : favorites.isPending ? (
        <ListSkeleton rows={4} />
      ) : favorites.data?.length ? (
        <View style={{ gap: spacing.md }}>
          {favorites.data.map((provider) => (
            <ProviderCard
              key={provider.id}
              provider={provider}
              isFavorite
              onFavorite={() =>
                removeFavorite.mutate(provider.id)
              }
              onPress={() => router.push({ pathname: '/provider/[id]', params: { id: provider.id } })}
            />
          ))}
        </View>
      ) : (
        <EmptyState
          icon={<Heart size={28} color={colors.primary} />}
          title={t('follow.none')}
          message={t('follow.noneBody')}
          actionLabel={t("messaging.browseProviders")}
          onAction={() => router.push('/explore')}
        />
      )}
    </Screen>
  );
}
