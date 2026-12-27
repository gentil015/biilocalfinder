import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { Heart, X } from '@/src/components/icons';
import { Press } from '@/src/components/ui/Press';
import { Text } from '@/src/components/ui/Typography';
import { useSaveIdea } from '@/src/features/ideas/use-ideas';
import { useI18n } from '@/src/i18n';
import type { Idea } from '@/src/services/api/endpoints/ideas';
import { useTheme } from '@/src/theme/ThemeProvider';
import { hit, radius, spacing, typography } from '@/src/theme/metrics';
import { formatBusinessName } from '@/src/utils/format';

/** A round heart that stays clear on any photo. */
export function IdeaHeart({ idea, onPress }: { idea: Pick<Idea, 'saved' | 'title'>; onPress: () => void }) {
  const { t } = useI18n();
  const { colors } = useTheme();
  return (
    <Press
      accessibilityRole="button"
      accessibilityLabel={`${t(idea.saved ? 'ideas.unsave' : 'core.save')}: ${idea.title}`}
      accessibilityState={{ selected: idea.saved }}
      onPress={onPress}
      style={styles.heart}
    >
      <Heart size={19} color={idea.saved ? colors.danger : '#17181A'} fill={idea.saved ? colors.danger : 'transparent'} />
    </Press>
  );
}

/** A photo to tap, and who did the work. In an album, a cross takes it out in place of the heart. */
export function IdeaTile({ idea, ratio = 1, width, onTake }: { idea: Idea; ratio?: number; width?: number; onTake?: (idea: Idea) => void }) {
  const router = useRouter();
  const { colors } = useTheme();
  const { t } = useI18n();
  const toggle = useSaveIdea();
  const name = formatBusinessName(idea.provider.businessName);
  return (
    <View style={[styles.root, width ? { width } : null]}>
      <Press
        accessibilityRole="button"
        accessibilityLabel={`${idea.title}. ${name}`}
        onPress={() => router.push({ pathname: '/idea/[id]', params: { id: idea.id } })}
        style={styles.press}
      >
        <View style={[styles.photo, { aspectRatio: ratio, backgroundColor: colors.surfaceMuted }]}>
          <Image source={{ uri: idea.url }} style={StyleSheet.absoluteFill} contentFit="cover" cachePolicy="memory-disk" transition={150} accessible={false} />
        </View>
        <Text style={[typography.small, styles.name, { color: colors.text }]} numberOfLines={1}>{name}</Text>
      </Press>
      {onTake ? (
        <Press accessibilityRole="button" accessibilityLabel={`${t('boards.take')}: ${idea.title}`} onPress={() => onTake(idea)} style={styles.heart}>
          <X size={19} color="#17181A" />
        </Press>
      ) : (
        <IdeaHeart idea={idea} onPress={() => toggle(idea)} />
      )}
    </View>
  );
}

const RATIOS = [0.75, 1, 0.9, 0.7, 1, 0.8];

/** Two columns; the photos have different heights, so it reads like a pin board. */
export function IdeaBoard({ ideas, onTake }: { ideas: Idea[]; onTake?: (idea: Idea) => void }) {
  const columns: { idea: Idea; ratio: number }[][] = [[], []];
  const heights = [0, 0];
  ideas.forEach((idea, index) => {
    const ratio = RATIOS[index % RATIOS.length];
    const shortest = heights[1] < heights[0] ? 1 : 0;
    columns[shortest].push({ idea, ratio });
    heights[shortest] += 1 / ratio + 0.2;
  });
  return (
    <View style={styles.board}>
      {columns.map((column, index) => (
        <View key={index} style={styles.column}>
          {column.map(({ idea, ratio }) => <IdeaTile key={idea.id} idea={idea} ratio={ratio} onTake={onTake} />)}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { position: 'relative' },
  press: { gap: 6 },
  photo: { borderRadius: radius.lg, overflow: 'hidden' },
  name: { fontWeight: '600', paddingHorizontal: 2 },
  heart: {
    position: 'absolute',
    top: spacing.sm,
    right: spacing.sm,
    width: hit.min,
    height: hit.min,
    borderRadius: hit.min / 2,
    backgroundColor: 'rgba(255,255,255,0.92)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  board: { flexDirection: 'row', gap: spacing.md },
  column: { flex: 1, minWidth: 0, gap: spacing.lg },
});
