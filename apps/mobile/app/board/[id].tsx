import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, StyleSheet, View } from 'react-native';
import { ArrowLeft, MessageCircle, Pencil, Upload } from '@/src/components/icons';
import { IdeaBoard } from '@/src/components/domain/IdeaTile';
import { PageHero } from '@/src/components/layout/PageHero';
import { BottomSheet } from '@/src/components/ui/BottomSheet';
import { Button } from '@/src/components/ui/Button';
import { ConfirmDialog } from '@/src/components/ui/ConfirmDialog';
import { IconButton } from '@/src/components/ui/IconButton';
import { Input } from '@/src/components/ui/Input';
import { Notice } from '@/src/components/ui/Notice';
import { Screen } from '@/src/components/ui/Screen';
import { ProfileSkeleton } from '@/src/components/ui/Skeleton';
import { EmptyState, ErrorState } from '@/src/components/ui/States';
import { useToast } from '@/src/components/ui/Toast';
import { useBoard, useBoardChange } from '@/src/features/boards/use-boards';
import { useI18n } from '@/src/i18n';
import { boardsApi } from '@/src/services/api/endpoints/boards';
import { useTheme } from '@/src/theme/ThemeProvider';
import { spacing } from '@/src/theme/metrics';
import { shareAnyWay, shareOnWhatsApp } from '@/src/utils/share';

/** One album: its photos, and a link for family. */
export default function BoardScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { colors } = useTheme();
  const { t } = useI18n();
  const { showToast } = useToast();
  const board = useBoard(id);
  const [name, setName] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const share = useBoardChange(async (send: (text: string) => Promise<unknown>) => {
    const { link } = await boardsApi.share(id);
    await send(`${t('boards.shareText', { name: board.data?.name ?? '' })}\n${link}`);
  });
  const stop = useBoardChange(async () => {
    await boardsApi.stopSharing(id);
    showToast(t('boards.stopped'), 'success');
  });
  const rename = useBoardChange(async (wanted: string) => {
    await boardsApi.rename(id, wanted);
    setName(null);
  });
  const take = useBoardChange((imageId: string) => boardsApi.setPhoto(id, imageId, false));
  const remove = useBoardChange(async () => {
    await boardsApi.remove(id);
    router.back();
  });

  if (!board.data) {
    return (
      <Screen>
        <IconButton icon={<ArrowLeft size={20} />} label={t('core.back')} onPress={() => router.back()} />
        {board.isLoading ? <ProfileSkeleton /> : <ErrorState message={t('boards.gone')} onRetry={() => void board.refetch()} />}
      </Screen>
    );
  }
  const { items, link } = board.data;

  return (
    <Screen
      padded={false}
      contentStyle={styles.page}
      refreshControl={<RefreshControl refreshing={board.isRefetching} onRefresh={() => void board.refetch()} tintColor={colors.text} />}
    >
      <PageHero
        back
        title={board.data.name}
        subtitle={t('boards.photos', { count: items.length })}
        action={<IconButton icon={<Pencil size={19} />} label={t('boards.rename')} onPress={() => setName(board.data.name)} />}
      />
      <View style={styles.body}>
        {items.length ? (
          <>
            <View style={styles.tight}>
              <Button label={t('boards.share')} icon={<MessageCircle size={19} />} loading={share.isPending} onPress={() => share.mutate(shareOnWhatsApp)} fullWidth />
              <Button label={t('boards.shareOther')} icon={<Upload size={18} />} variant="secondary" disabled={share.isPending} onPress={() => share.mutate(shareAnyWay)} fullWidth />
            </View>
            {link ? <Notice message={t('boards.shared')} tone="info" /> : null}
            <IdeaBoard ideas={items} onTake={(idea) => take.mutate(idea.id)} />
          </>
        ) : (
          <EmptyState title={t('boards.empty')} message={t('boards.emptyBody')} actionLabel={t('ideas.look')} onAction={() => router.push('/ideas')} />
        )}
        <View>
          {link ? <Button label={t('boards.stop')} variant="ghost" size="sm" loading={stop.isPending} onPress={() => stop.mutate(undefined)} /> : null}
          <Button label={t('boards.delete')} variant="ghost" size="sm" onPress={() => setDeleting(true)} />
        </View>
      </View>

      <BottomSheet
        visible={name !== null}
        title={t('boards.rename')}
        onClose={() => setName(null)}
        footer={<Button label={t('core.save')} disabled={!name?.trim()} loading={rename.isPending} onPress={() => rename.mutate(name!.trim())} fullWidth />}
      >
        <Input label={t('boards.name')} value={name ?? ''} onChangeText={setName} maxLength={60} />
      </BottomSheet>
      <ConfirmDialog
        visible={deleting}
        title={t('boards.delete')}
        message={t('boards.deleteBody')}
        confirmLabel={t('core.delete')}
        cancelLabel={t('core.back')}
        destructive
        loading={remove.isPending}
        onConfirm={() => remove.mutate(undefined)}
        onCancel={() => setDeleting(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { paddingBottom: spacing.xxl, gap: spacing.md },
  body: { paddingHorizontal: spacing.lg, gap: spacing.lg },
  tight: { gap: spacing.sm },
});
