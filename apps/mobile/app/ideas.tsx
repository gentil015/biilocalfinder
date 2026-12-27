import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { Heart } from '@/src/components/icons';
import { BoardRow } from '@/src/components/domain/BoardRow';
import { IdeaBoard } from '@/src/components/domain/IdeaTile';
import { PageHero } from '@/src/components/layout/PageHero';
import { Button } from '@/src/components/ui/Button';
import { Chip } from '@/src/components/ui/Chip';
import { Screen } from '@/src/components/ui/Screen';
import { ProfileSkeleton } from '@/src/components/ui/Skeleton';
import { EmptyState, ErrorState } from '@/src/components/ui/States';
import { useIdeas, useSavedIdeas } from '@/src/features/ideas/use-ideas';
import { useI18n } from '@/src/i18n';
import { useAuthStore } from '@/src/stores/auth.store';
import { useTheme } from '@/src/theme/ThemeProvider';
import { spacing } from '@/src/theme/metrics';

/** How close to the end of the page the next photos start to load. */
const EARLY = 900;

/** Photos of real work to look through, and the ones this person kept. */
export default function IdeasScreen() {
  const params = useLocalSearchParams<{ saved?: string }>();
  const router = useRouter();
  const { colors } = useTheme();
  const { t } = useI18n();
  const signedIn = useAuthStore((state) => state.status === 'authenticated');
  const [onlySaved, setOnlySaved] = useState(params.saved === '1');
  const [category, setCategory] = useState<string>();
  const ideas = useIdeas(category);
  const saved = useSavedIdeas(onlySaved);
  const source = onlySaved ? saved : ideas;
  const pages = ideas.data?.pages ?? [];
  // A new photo can move the pages, so one photo may arrive twice.
  const all = [...new Map(pages.flatMap((page) => page.items).map((idea) => [idea.id, idea])).values()];
  const shown = onlySaved ? (saved.data ?? []) : all;
  const everything = useIdeas();
  const categories = everything.data?.pages[0]?.categories ?? [];

  const loadMore = () => {
    if (!onlySaved && ideas.hasNextPage && !ideas.isFetchingNextPage && !ideas.isError) void ideas.fetchNextPage();
  };

  return (
    <Screen scroll={false} padded={false} contentStyle={styles.fill}>
      <ScrollView
        contentContainerStyle={styles.page}
        scrollEventThrottle={64}
        onScroll={({ nativeEvent: { contentOffset, contentSize, layoutMeasurement } }) => {
          if (contentOffset.y + layoutMeasurement.height > contentSize.height - EARLY) loadMore();
        }}
        refreshControl={<RefreshControl refreshing={source.isRefetching && !ideas.isFetchingNextPage} onRefresh={() => void source.refetch()} tintColor={colors.text} />}
      >
        <PageHero back title={t(onlySaved ? 'ideas.saved' : 'ideas.title')} subtitle={onlySaved ? undefined : t('ideas.subtitle')} />
        {signedIn || categories.length > 1 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            {signedIn ? (
              <Chip
                label={t('ideas.savedShort')}
                icon={<Heart size={16} color={onlySaved ? colors.white : colors.textSecondary} />}
                selected={onlySaved}
                onPress={() => setOnlySaved((value) => !value)}
              />
            ) : null}
            {categories.length > 1 ? (
              <>
                <Chip label={t('common.all')} selected={!onlySaved && !category} onPress={() => { setOnlySaved(false); setCategory(undefined); }} />
                {categories.map(({ slug, name }) => (
                  <Chip key={slug} label={name} selected={!onlySaved && category === slug} onPress={() => { setOnlySaved(false); setCategory(slug); }} />
                ))}
              </>
            ) : null}
          </ScrollView>
        ) : null}

        {onlySaved && signedIn ? <BoardRow /> : null}

        <View style={styles.body}>
          {source.isError && !shown.length ? (
            <ErrorState message={t('core.loadError')} onRetry={() => void source.refetch()} />
          ) : source.isLoading ? (
            <ProfileSkeleton />
          ) : shown.length ? (
            <IdeaBoard ideas={shown} />
          ) : onlySaved ? (
            <EmptyState title={t('ideas.noSaved')} message={t('ideas.noSavedBody')} actionLabel={t('ideas.look')} onAction={() => setOnlySaved(false)} />
          ) : (
            <EmptyState title={t('ideas.none')} message={t('ideas.noneBody')} actionLabel={t('core.postJob')} onAction={() => router.push('/request/new')} />
          )}
          {!onlySaved && ideas.isFetchingNextPage ? <ActivityIndicator color={colors.text} /> : null}
          {!onlySaved && ideas.hasNextPage && !ideas.isFetchingNextPage ? (
            <Button label={t('ideas.more')} variant="secondary" onPress={() => void ideas.fetchNextPage()} />
          ) : null}
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  page: { paddingBottom: spacing.xxl, gap: spacing.md },
  chips: { gap: spacing.sm, paddingHorizontal: spacing.lg },
  body: { paddingHorizontal: spacing.lg, gap: spacing.xl },
});
