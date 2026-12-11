import { useI18n } from '@/src/i18n';
import { CalendarDays, Film, X } from '@/src/components/icons';
import { Image } from 'expo-image';
import { useState } from 'react';
import {
  FlatList,
  Linking,
  Modal,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '@/src/components/ui/Typography';
import { Badge } from '@/src/components/ui/Badges';
import { Card } from '@/src/components/ui/Card';
import { useReducedMotion } from '@/src/hooks/useReducedMotion';
import { useTheme } from '@/src/theme/ThemeProvider';
import { radius, spacing, typography } from '@/src/theme/metrics';
import type { ProviderPortfolio, ProviderPortfolioImage } from '@/src/types/api';
import { formatDate, formatServiceTitle } from '@/src/utils/format';

type MediaRole = 'BEFORE' | 'AFTER';

interface MediaItem {
  id: string;
  uri: string;
  mediaType: 'IMAGE' | 'VIDEO';
  beforeAfterRole: MediaRole | null;
  beforeAfterGroup: string | null;
}

interface BeforeAfterPair {
  before?: MediaItem;
  after?: MediaItem;
}

interface ViewerState {
  items: MediaItem[];
  index: number;
  title: string;
  subtitle?: string;
  description?: string;
}

function normalizeMedia(image: ProviderPortfolioImage): MediaItem | null {
  const uri = image.url ?? image.storageKey;
  if (!uri) return null;
  return {
    id: image.id,
    uri,
    mediaType: image.mediaType === 'VIDEO' ? 'VIDEO' : 'IMAGE',
    beforeAfterRole: image.beforeAfterRole ?? null,
    beforeAfterGroup: image.beforeAfterGroup ?? null,
  };
}

// Splits a project's media into complete before/after pairs and everything
// else. An orphaned BEFORE or AFTER (its partner was removed) falls back to a
// normal tile so it is never hidden from clients.
function splitMedia(images: MediaItem[]): { pairs: BeforeAfterPair[]; singles: MediaItem[] } {
  const groups = new Map<string, BeforeAfterPair>();
  const singles: MediaItem[] = [];

  for (const image of images) {
    if (image.beforeAfterGroup && image.beforeAfterRole) {
      const pair = groups.get(image.beforeAfterGroup) ?? {};
      pair[image.beforeAfterRole === 'BEFORE' ? 'before' : 'after'] = image;
      groups.set(image.beforeAfterGroup, pair);
    } else {
      singles.push(image);
    }
  }

  const pairs: BeforeAfterPair[] = [];
  groups.forEach((pair) => {
    if (pair.before && pair.after) pairs.push(pair);
    else {
      if (pair.before) singles.push(pair.before);
      if (pair.after) singles.push(pair.after);
    }
  });

  return { pairs, singles };
}

function MediaTile({
  item,
  label,
  roleLabel,
  style,
  onPress,
}: {
  item: MediaItem;
  label: string;
  roleLabel?: string;
  style?: StyleProp<ViewStyle>;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const isVideo = item.mediaType === 'VIDEO';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.tile, { backgroundColor: colors.surfaceMuted }, style, pressed && styles.pressed]}
    >
      {isVideo ? (
        <View style={styles.tileFill}>
          <Film size={22} color={colors.textMuted} />
        </View>
      ) : (
        <Image
          source={{ uri: item.uri }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          cachePolicy="memory-disk"
          transition={150}
        />
      )}
      {roleLabel ? (
        <View style={styles.rolePill}>
          <Text style={[typography.eyebrow, { color: colors.white }]}>{roleLabel}</Text>
        </View>
      ) : null}
      {isVideo ? (
        <View style={styles.videoBadge}>
          <Film size={11} color={colors.white} />
        </View>
      ) : null}
    </Pressable>
  );
}

function ProjectCard({
  project,
  onOpenImage,
}: {
  project: ProviderPortfolio;
  onOpenImage: (project: ProviderPortfolio, items: MediaItem[], imageId: string) => void;
}) {
  const { t } = useI18n();
  const { colors } = useTheme();
  const [gridWidth, setGridWidth] = useState(0);

  const media = (project.images ?? [])
    .map(normalizeMedia)
    .filter((item): item is MediaItem => item !== null);
  const { pairs, singles } = splitMedia(media);
  const images = media.filter((item) => item.mediaType === 'IMAGE');

  const serviceName = project.service?.name ? formatServiceTitle(project.service.name) : null;
  const dateLabel = project.projectDate ? formatDate(project.projectDate) : null;

  const columns = 3;
  const gap = spacing.sm;
  const tileSize = gridWidth > 0 ? Math.floor((gridWidth - gap * (columns - 1)) / columns) : 0;

  const openTile = (item: MediaItem) => {
    if (item.mediaType === 'VIDEO') {
      void Linking.openURL(item.uri).catch(() => undefined);
      return;
    }
    onOpenImage(project, images, item.id);
  };

  const mediaIndex = (item: MediaItem) => Math.max(0, media.findIndex((entry) => entry.id === item.id));
  const tileLabel = (item: MediaItem) => {
    const kind = item.mediaType === 'VIDEO' ? t('ui.video') : t('messaging.photo');
    const position = `${mediaIndex(item) + 1} / ${media.length}`;
    return [t('ui.open'), kind, position, project.title].filter(Boolean).join(' · ');
  };

  return (
    <Card variant="muted" style={styles.projectCard}>
      {project.title ? (
        <Text style={[typography.bodyStrong, { color: colors.text }]} numberOfLines={2}>
          {project.title}
        </Text>
      ) : null}

      {serviceName || dateLabel ? (
        <View style={styles.metaRow}>
          {serviceName ? (
            <Text style={[typography.caption, { color: colors.primary }]} numberOfLines={1}>
              {serviceName}
            </Text>
          ) : null}
          {serviceName && dateLabel ? (
            <Text style={[typography.caption, { color: colors.textMuted }]}>·</Text>
          ) : null}
          {dateLabel ? (
            <View style={styles.dateRow}>
              <CalendarDays size={13} color={colors.textMuted} />
              <Text style={[typography.caption, { color: colors.textMuted }]}>{dateLabel}</Text>
            </View>
          ) : null}
        </View>
      ) : null}

      {project.description ? (
        <Text style={[typography.small, { color: colors.textSecondary }]} numberOfLines={3}>
          {project.description}
        </Text>
      ) : null}

      {pairs.map((pair, pairIndex) => (
        <View key={`pair-${pairIndex}`} style={styles.pairRow}>
          {pair.before ? (
            <MediaTile
              item={pair.before}
              roleLabel={t('ui.before')}
              style={styles.pairTile}
              label={tileLabel(pair.before)}
              onPress={() => openTile(pair.before!)}
            />
          ) : null}
          {pair.after ? (
            <MediaTile
              item={pair.after}
              roleLabel={t('ui.after')}
              style={styles.pairTile}
              label={tileLabel(pair.after)}
              onPress={() => openTile(pair.after!)}
            />
          ) : null}
        </View>
      ))}

      {singles.length ? (
        <View style={styles.grid} onLayout={(event) => setGridWidth(event.nativeEvent.layout.width)}>
          {singles.map((item) => (
            <MediaTile
              key={item.id}
              item={item}
              style={tileSize ? { width: tileSize, height: tileSize } : styles.gridFallback}
              label={tileLabel(item)}
              onPress={() => openTile(item)}
            />
          ))}
        </View>
      ) : null}
    </Card>
  );
}

function PortfolioLightbox({ viewer, onClose }: { viewer: ViewerState; onClose: () => void }) {
  const { t } = useI18n();
  const { colors } = useTheme();
  const reducedMotion = useReducedMotion();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [index, setIndex] = useState(viewer.index);

  const mediaHeight = Math.max(220, Math.round(height * 0.68));
  const active = viewer.items[index];

  return (
    <Modal
      visible
      transparent
      animationType={reducedMotion ? 'none' : 'fade'}
      presentationStyle="overFullScreen"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.viewer}>
        <View style={[styles.viewerTop, { paddingTop: insets.top + spacing.sm }]}>
          <Text style={[typography.caption, { color: 'rgba(255,255,255,0.74)' }]}>
            {index + 1} / {viewer.items.length}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('common.close')}
            hitSlop={8}
            onPress={onClose}
            style={({ pressed }) => [styles.viewerClose, pressed && styles.pressed]}
          >
            <X size={20} color={colors.white} />
          </Pressable>
        </View>

        <FlatList
          data={viewer.items}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          initialScrollIndex={viewer.index}
          getItemLayout={(_, itemIndex) => ({ length: width, offset: width * itemIndex, index: itemIndex })}
          keyExtractor={(item) => item.id}
          style={{ height: mediaHeight }}
          onMomentumScrollEnd={(event) => {
            const next = Math.round(event.nativeEvent.contentOffset.x / width);
            setIndex(Math.min(Math.max(next, 0), viewer.items.length - 1));
          }}
          renderItem={({ item }) => (
            <View style={{ width, height: mediaHeight, alignItems: 'center', justifyContent: 'center', padding: spacing.sm }}>
              <Image
                source={{ uri: item.uri }}
                style={{ width: '100%', height: '100%' }}
                contentFit="contain"
                cachePolicy="memory-disk"
                transition={150}
              />
            </View>
          )}
        />

        <View style={[styles.viewerFooter, { paddingBottom: insets.bottom + spacing.lg }]}>
          <View style={styles.viewerFooterHead}>
            {viewer.title ? (
              <Text style={[typography.bodyStrong, { color: colors.white, flex: 1 }]} numberOfLines={2}>
                {viewer.title}
              </Text>
            ) : null}
            {active?.beforeAfterRole ? (
              <Badge label={active.beforeAfterRole === 'BEFORE' ? t('ui.before') : t('ui.after')} tone="accent" />
            ) : null}
          </View>
          {viewer.subtitle ? (
            <Text style={[typography.caption, { color: 'rgba(255,255,255,0.68)' }]} numberOfLines={1}>
              {viewer.subtitle}
            </Text>
          ) : null}
          {viewer.description ? (
            <Text style={[typography.small, { color: 'rgba(255,255,255,0.6)' }]} numberOfLines={2}>
              {viewer.description}
            </Text>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

export function ProviderPortfolioGallery({ projects }: { projects: ProviderPortfolio[] }) {
  const [viewer, setViewer] = useState<ViewerState | null>(null);

  const openImage = (project: ProviderPortfolio, items: MediaItem[], imageId: string) => {
    if (items.length === 0) return;
    const index = Math.max(
      0,
      items.findIndex((item) => item.id === imageId),
    );
    setViewer({
      items,
      index,
      title: project.title ?? '',
      subtitle: [
        project.service?.name ? formatServiceTitle(project.service.name) : null,
        project.projectDate ? formatDate(project.projectDate) : null,
      ]
        .filter(Boolean)
        .join(' · ') || undefined,
      description: project.description ?? undefined,
    });
  };

  return (
    <View style={styles.list}>
      {projects.map((project) => (
        <ProjectCard key={project.id} project={project} onOpenImage={openImage} />
      ))}
      {viewer ? <PortfolioLightbox viewer={viewer} onClose={() => setViewer(null)} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.sm },
  projectCard: { gap: spacing.sm },
  metaRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.xs },
  dateRow: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  gridFallback: { flexBasis: '30%', aspectRatio: 1 },
  pairRow: { flexDirection: 'row', gap: spacing.sm },
  pairTile: { flex: 1, aspectRatio: 1 },
  tile: { borderRadius: radius.md, overflow: 'hidden' },
  tileFill: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  rolePill: {
    position: 'absolute',
    top: spacing.xs,
    left: spacing.xs,
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(12, 28, 22, 0.72)',
  },
  videoBadge: {
    position: 'absolute',
    top: spacing.xs,
    right: spacing.xs,
    padding: 4,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(12, 28, 22, 0.72)',
  },
  pressed: { opacity: 0.82 },
  viewer: { flex: 1, backgroundColor: 'rgba(4, 10, 8, 0.96)' },
  viewerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.sm,
  },
  viewerClose: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.28)',
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  viewerFooter: {
    gap: spacing.xs,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.12)',
  },
  viewerFooterHead: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
