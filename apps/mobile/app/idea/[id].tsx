import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { ArrowLeft, ChevronRight, Images } from '@/src/components/icons';
import { BoardSheet } from '@/src/components/domain/BoardSheet';
import { IdeaBoard, IdeaHeart } from '@/src/components/domain/IdeaTile';
import { Avatar } from '@/src/components/ui/Badges';
import { Button } from '@/src/components/ui/Button';
import { SectionHeader } from '@/src/components/ui/Card';
import { Chip } from '@/src/components/ui/Chip';
import { IconButton } from '@/src/components/ui/IconButton';
import { Press } from '@/src/components/ui/Press';
import { Screen } from '@/src/components/ui/Screen';
import { ProfileSkeleton } from '@/src/components/ui/Skeleton';
import { ErrorState } from '@/src/components/ui/States';
import { Text } from '@/src/components/ui/Typography';
import { useIdea, useSaveIdea } from '@/src/features/ideas/use-ideas';
import { useI18n } from '@/src/i18n';
import { useAuthStore } from '@/src/stores/auth.store';
import { useTheme } from '@/src/theme/ThemeProvider';
import { borderWidth, radius, spacing, typography } from '@/src/theme/metrics';
import { formatAddress, formatBusinessName } from '@/src/utils/format';
import { factsOf } from '@/src/utils/portfolio';

/** One photo, who did it, and one button to ask for the same. */
export default function IdeaScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { colors } = useTheme();
  const { t } = useI18n();
  const status = useAuthStore((state) => state.status);
  const idea = useIdea(id);
  const toggle = useSaveIdea();
  const [ratio, setRatio] = useState(1);
  const [before, setBefore] = useState(false);
  const [albums, setAlbums] = useState(false);

  const back = <IconButton icon={<ArrowLeft size={20} />} label={t('core.back')} onPress={() => router.back()} />;
  if (idea.isLoading) return <Screen>{back}<ProfileSkeleton /></Screen>;
  if (!idea.data) {
    return (
      <Screen>
        {back}
        <ErrorState message={t('ideas.gone')} onRetry={() => void idea.refetch()} />
      </Screen>
    );
  }

  const data = idea.data;
  const { provider } = data;
  const name = formatBusinessName(provider.businessName);
  const about = [
    provider.reviewCount > 0 ? `★ ${provider.rating.toFixed(1)} (${provider.reviewCount})` : t('ui.new-provider'),
    formatAddress(provider.city ?? ''),
  ].filter(Boolean).join(' · ');
  const facts = factsOf(data.details);

  const signedIn = () => {
    if (status !== 'loading' && status !== 'authenticated') router.push({ pathname: '/login', params: { redirect: `/idea/${id}` } });
    return status === 'authenticated';
  };
  const want = () => {
    if (!signedIn()) return;
    router.push({
      pathname: '/request/new',
      params: {
        providerId: provider.id,
        ...(data.serviceId ? { serviceId: data.serviceId } : {}),
        description: t('ideas.wantText', { title: data.title }),
        photoUrl: data.url,
      },
    });
  };

  return (
    <Screen scroll={false} padded={false} edges={['top', 'bottom']} contentStyle={styles.fill}>
      <ScrollView contentContainerStyle={styles.page}>
        <View style={[styles.photo, { aspectRatio: ratio, backgroundColor: colors.surfaceMuted }]}>
          <Image
            source={{ uri: before && data.beforeUrl ? data.beforeUrl : data.url }}
            style={StyleSheet.absoluteFill}
            contentFit="cover"
            transition={150}
            accessibilityLabel={data.title}
            onLoad={({ source }) => {
              // The frame follows the finished work and does not jump between the two.
              if (!before && source.width && source.height) setRatio(Math.min(1.6, Math.max(0.7, source.width / source.height)));
            }}
          />
          <View style={styles.back}>{back}</View>
          <IdeaHeart idea={data} onPress={() => toggle(data)} />
        </View>
        {data.beforeUrl ? (
          <View style={styles.chips}>
            <Chip label={t('ui.before')} selected={before} onPress={() => setBefore(true)} />
            <Chip label={t('ui.after')} selected={!before} onPress={() => setBefore(false)} />
          </View>
        ) : null}

        <View style={styles.words}>
          <Text accessibilityRole="header" style={[typography.h1, { color: colors.text }]}>{data.title}</Text>
          {facts.length ? <Text style={[typography.small, { color: colors.textMuted }]}>{facts.map((key) => t(key)).join(' · ')}</Text> : null}
          {data.description ? <Text style={[typography.body, { color: colors.textSecondary }]}>{data.description}</Text> : null}
          <Button
            label={t('boards.add')}
            icon={<Images size={18} />}
            variant="secondary"
            size="sm"
            onPress={() => signedIn() && setAlbums(true)}
            style={styles.album}
          />
        </View>

        <Press
          accessibilityRole="button"
          accessibilityLabel={`${name}. ${t('core.seeProfile')}`}
          onPress={() => router.push({ pathname: '/provider/[id]', params: { id: provider.id } })}
          style={[styles.person, { backgroundColor: colors.surface }]}
        >
          <Avatar uri={provider.avatarUrl} name={name} size={48} />
          <View style={styles.fill}>
            <Text style={[typography.bodyStrong, { color: colors.text }]} numberOfLines={1}>{name}</Text>
            <Text style={[typography.small, { color: colors.textMuted }]} numberOfLines={1}>{about}</Text>
          </View>
          <ChevronRight size={18} color={colors.textMuted} />
        </Press>

        {data.more.length ? (
          <View>
            <SectionHeader title={t('ideas.moreBy', { provider: name })} />
            <IdeaBoard ideas={data.more} />
          </View>
        ) : null}
      </ScrollView>
      <View style={[styles.bottom, { borderTopColor: colors.border, backgroundColor: colors.background }]}>
        <Button label={t('ideas.want')} onPress={want} fullWidth />
        <Text style={[typography.caption, styles.center, { color: colors.textMuted }]}>{t('ideas.free')}</Text>
      </View>
      <BoardSheet imageId={id} visible={albums} onClose={() => setAlbums(false)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, minWidth: 0 },
  page: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.xxl, gap: spacing.lg },
  photo: { borderRadius: radius.xl, overflow: 'hidden' },
  back: { position: 'absolute', top: spacing.sm, left: spacing.sm },
  chips: { flexDirection: 'row', gap: spacing.sm },
  words: { gap: spacing.xs },
  album: { alignSelf: 'flex-start', marginTop: spacing.sm },
  person: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md, borderRadius: radius.lg },
  bottom: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.sm, gap: spacing.xs, borderTopWidth: borderWidth.thin },
  center: { textAlign: 'center' },
});
