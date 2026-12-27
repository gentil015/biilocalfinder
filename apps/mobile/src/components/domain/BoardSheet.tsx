import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Check, Plus } from '@/src/components/icons';
import { BoardCover } from '@/src/components/domain/BoardRow';
import { BottomSheet } from '@/src/components/ui/BottomSheet';
import { Button } from '@/src/components/ui/Button';
import { Input } from '@/src/components/ui/Input';
import { Notice } from '@/src/components/ui/Notice';
import { Press } from '@/src/components/ui/Press';
import { ListSkeleton } from '@/src/components/ui/Skeleton';
import { Text } from '@/src/components/ui/Typography';
import { useBoardChange, useBoards } from '@/src/features/boards/use-boards';
import { useI18n } from '@/src/i18n';
import { boardsApi } from '@/src/services/api/endpoints/boards';
import { useTheme } from '@/src/theme/ThemeProvider';
import { radius, spacing, typography } from '@/src/theme/metrics';

/** Tap an album to put this photo in it, or tap again to take it out. */
export function BoardSheet({ imageId, visible, onClose }: { imageId: string; visible: boolean; onClose: () => void }) {
  const { t } = useI18n();
  const { colors } = useTheme();
  const boards = useBoards(imageId, visible);
  const [name, setName] = useState('');
  const put = useBoardChange(({ id, has }: { id: string; has: boolean }) => boardsApi.setPhoto(id, imageId, has));
  const create = useBoardChange(async (wanted: string) => {
    const board = await boardsApi.create(wanted);
    await boardsApi.setPhoto(board.id, imageId, true);
    setName('');
  });

  return (
    <BottomSheet visible={visible} title={t('boards.add')} onClose={onClose} footer={<Button label={t('core.done')} onPress={onClose} fullWidth />}>
      <View style={styles.list}>
        {boards.isLoading ? <ListSkeleton rows={2} /> : null}
        {boards.isError ? <Notice message={t('core.loadError')} tone="error" /> : null}
        {boards.data?.map((board) => (
          <Press
            key={board.id}
            accessibilityRole="checkbox"
            accessibilityLabel={board.name}
            accessibilityState={{ checked: Boolean(board.has) }}
            disabled={put.isPending}
            onPress={() => put.mutate({ id: board.id, has: !board.has })}
            style={[styles.row, { backgroundColor: board.has ? colors.goldSoft : colors.surfaceAlt }]}
          >
            <BoardCover board={board} size={52} />
            <View style={styles.fill}>
              <Text style={[typography.bodyStrong, { color: colors.text }]} numberOfLines={1}>{board.name}</Text>
              <Text style={[typography.caption, { color: colors.textMuted }]}>{t('boards.photos', { count: board.count })}</Text>
            </View>
            {board.has ? <Check size={22} color={colors.success} /> : <Plus size={22} color={colors.textMuted} />}
          </Press>
        ))}
        <Input label={t('boards.new')} value={name} onChangeText={setName} placeholder={t('boards.example')} maxLength={60} />
        <Button
          label={t('boards.create')}
          variant="secondary"
          disabled={!name.trim()}
          loading={create.isPending}
          onPress={() => create.mutate(name.trim())}
          fullWidth
        />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.sm, paddingRight: spacing.lg, borderRadius: radius.lg },
  fill: { flex: 1, minWidth: 0 },
});
