import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Images, Plus } from '@/src/components/icons';
import { BottomSheet } from '@/src/components/ui/BottomSheet';
import { Button } from '@/src/components/ui/Button';
import { Input } from '@/src/components/ui/Input';
import { Press } from '@/src/components/ui/Press';
import { Text } from '@/src/components/ui/Typography';
import { useBoardChange, useBoards } from '@/src/features/boards/use-boards';
import { useI18n } from '@/src/i18n';
import { boardsApi, type Board } from '@/src/services/api/endpoints/boards';
import { useTheme } from '@/src/theme/ThemeProvider';
import { radius, spacing, typography } from '@/src/theme/metrics';

const SIZE = 124;

/** The newest photo of an album, or an icon when it is empty. */
export function BoardCover({ board, size }: { board: Pick<Board, 'covers'>; size: number }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.cover, { width: size, height: size, borderRadius: size > 80 ? radius.lg : radius.md, backgroundColor: colors.surfaceMuted }]}>
      {board.covers[0] ? (
        <Image source={{ uri: board.covers[0] }} style={StyleSheet.absoluteFill} contentFit="cover" cachePolicy="memory-disk" accessible={false} />
      ) : (
        <Images size={size * 0.34} color={colors.textMuted} />
      )}
    </View>
  );
}

/** All albums side by side, the first tile makes a new one. */
export function BoardRow() {
  const { t } = useI18n();
  const { colors } = useTheme();
  const router = useRouter();
  const boards = useBoards();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const create = useBoardChange(async (wanted: string) => {
    const { id } = await boardsApi.create(wanted);
    setOpen(false);
    setName('');
    router.push({ pathname: '/board/[id]', params: { id } });
  });

  return (
    <View>
      <Text accessibilityRole="header" style={[typography.h2, styles.title, { color: colors.text }]}>{t('boards.title')}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        <Press accessibilityRole="button" accessibilityLabel={t('boards.new')} onPress={() => setOpen(true)} style={styles.tile}>
          <View style={[styles.cover, styles.big, { backgroundColor: colors.goldSoft }]}><Plus size={34} color={colors.text} /></View>
          <Text style={[typography.small, styles.name, { color: colors.text }]} numberOfLines={1}>{t('boards.new')}</Text>
        </Press>
        {boards.data?.map((board) => (
          <Press
            key={board.id}
            accessibilityRole="button"
            accessibilityLabel={`${board.name}. ${t('boards.photos', { count: board.count })}`}
            onPress={() => router.push({ pathname: '/board/[id]', params: { id: board.id } })}
            style={styles.tile}
          >
            <BoardCover board={board} size={SIZE} />
            <Text style={[typography.small, styles.name, { color: colors.text }]} numberOfLines={1}>{board.name}</Text>
            <Text style={[typography.caption, { color: colors.textMuted }]}>{t('boards.photos', { count: board.count })}</Text>
          </Press>
        ))}
      </ScrollView>
      <BottomSheet
        visible={open}
        title={t('boards.new')}
        onClose={() => setOpen(false)}
        footer={<Button label={t('boards.create')} disabled={!name.trim()} loading={create.isPending} onPress={() => create.mutate(name.trim())} fullWidth />}
      >
        <Input label={t('boards.name')} value={name} onChangeText={setName} placeholder={t('boards.example')} maxLength={60} />
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  title: { paddingHorizontal: spacing.lg, marginBottom: spacing.md },
  row: { gap: spacing.md, paddingHorizontal: spacing.lg },
  tile: { width: SIZE, gap: 2 },
  cover: { overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  big: { width: SIZE, height: SIZE, borderRadius: radius.lg },
  name: { fontWeight: '600', marginTop: spacing.xs },
});
