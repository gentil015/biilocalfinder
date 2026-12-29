import { Photo } from '@/src/components/ui/Photo';
import { useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { FlatList, Linking, Modal, PanResponder, Pressable, StyleSheet, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { ArrowRight, Maximize2, MoveHorizontal, Play, X } from '@/src/components/icons';
import { Button } from '@/src/components/ui/Button';
import { Chip } from '@/src/components/ui/Chip';
import { Press } from '@/src/components/ui/Press';
import { Text } from '@/src/components/ui/Typography';
import { useReducedMotion } from '@/src/hooks/useReducedMotion';
import { useI18n } from '@/src/i18n';
import { useTheme } from '@/src/theme/ThemeProvider';
import { hit, radius, spacing, typography } from '@/src/theme/metrics';
import { factsOf, pairNames, splitMedia, type PortfolioMedia, type PortfolioProject } from '@/src/utils/portfolio';

type Open = (image: PortfolioMedia) => void;

const NIGHT = '#17181A';
const SUN = '#F0A81C';
const FIRST = 4;
const GAP = 6;

const openLink = (url: string) => void Linking.openURL(url).catch(() => undefined);

/** Dark at the bottom, so white words stay readable on any photo. */
function Shade() {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0.25" stopColor={NIGHT} stopOpacity="0" />
            <Stop offset="0.7" stopColor={NIGHT} stopOpacity="0.72" />
            <Stop offset="1" stopColor={NIGHT} stopOpacity="0.96" />
          </LinearGradient>
        </Defs>
        <Rect width="100%" height="100%" fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}

function Picture({ image, large, style, onRatio }: { image: PortfolioMedia; large?: boolean; style?: StyleProp<ViewStyle>; onRatio?: (ratio: number) => void }) {
  if (image.mediaType === 'VIDEO') {
    return (
      <View style={[StyleSheet.absoluteFill, styles.center, { backgroundColor: NIGHT }, style]}>
        <View style={styles.play}><Play size={20} color={NIGHT} fill={NIGHT} /></View>
      </View>
    );
  }
  return (
    <Photo
      uri={image.url}
      width={large ? 800 : 480}
      style={[StyleSheet.absoluteFill, style as object]}
      transition={150}
      onLoad={onRatio && (({ source }) => source.width && source.height && onRatio(source.width / source.height))}
    />
  );
}

function Tile({ image, large, label, onOpen, style, children, onRatio }: {
  image: PortfolioMedia;
  /** Wider than half the screen. */
  large?: boolean;
  label: string;
  onOpen: Open;
  style?: StyleProp<ViewStyle>;
  children?: ReactNode;
  onRatio?: (ratio: number) => void;
}) {
  const { t } = useI18n();
  const { colors } = useTheme();
  return (
    <Press accessibilityRole="button" accessibilityLabel={`${t('ui.open')}: ${label}`} onPress={() => onOpen(image)} style={[styles.tile, { backgroundColor: colors.surfaceMuted }, style]}>
      <Picture image={image} large={large} onRatio={onRatio} />
      {children}
    </Press>
  );
}

function Tag({ label, color = NIGHT, style }: { label: string; color?: string; style: ViewStyle }) {
  return (
    <View pointerEvents="none" style={[styles.tag, { backgroundColor: color }, style]}>
      <Text style={[typography.eyebrow, styles.white]}>{label}</Text>
    </View>
  );
}

/** Two photos of the same place; the line between them follows the finger. */
function Compare({ before, after, title, onOpen }: { before: PortfolioMedia; after: PortfolioMedia; title: string; onOpen: Open }) {
  const { t } = useI18n();
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const [place, setPlace] = useState(0.5);
  const now = useRef({ width: 0, place: 0.5, start: 0.5 });
  now.current.width = width;
  now.current.place = place;
  const move = (value: number) => setPlace(Math.min(1, Math.max(0, value)));
  // Only a sideways drag moves the line, so the page still scrolls up and down.
  const [pan] = useState(() =>
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, drag) => Math.abs(drag.dx) > 4 && Math.abs(drag.dx) > Math.abs(drag.dy),
      onPanResponderGrant: () => {
        now.current.start = now.current.place;
      },
      onPanResponderMove: (_, drag) => move(now.current.start + drag.dx / (now.current.width || 1)),
      onPanResponderTerminationRequest: () => false,
    }),
  );
  return (
    <View
      {...pan.panHandlers}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      style={[styles.tile, styles.wide, { backgroundColor: colors.surfaceMuted }]}
    >
      <View
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={`${t('work.compare')}: ${title}`}
        accessibilityValue={{ min: 0, max: 100, now: Math.round(place * 100) }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={({ nativeEvent }) => move(place + (nativeEvent.actionName === 'increment' ? 0.2 : -0.2))}
        style={StyleSheet.absoluteFill}
      >
        <Picture image={after} large />
        <View style={[styles.reveal, { width: width * place }]}>
          <View style={{ width, height: '100%' }}><Picture image={before} large /></View>
        </View>
      </View>
      <View pointerEvents="none" style={[styles.line, { left: width * place - 1.5 }]}>
        <View style={styles.knob}><MoveHorizontal size={20} color={NIGHT} /></View>
      </View>
      <Tag label={t('ui.before')} style={{ left: 12, bottom: 12 }} />
      <Tag label={t('ui.after')} style={{ right: 12, bottom: 12 }} />
      <Press accessibilityRole="button" accessibilityLabel={`${t('ui.open')}: ${title}`} onPress={() => onOpen(after)} style={styles.expand}>
        <Maximize2 size={17} color="#FFFFFF" />
      </Press>
    </View>
  );
}

/** The problem on the left, the result on the right. */
function Repair({ before, after, title, onOpen }: { before: PortfolioMedia; after: PortfolioMedia; title: string; onOpen: Open }) {
  const { t } = useI18n();
  const [problem, result] = pairNames('REPAIR');
  return (
    <View style={styles.row}>
      <Tile image={before} label={`${t(problem)}, ${title}`} onOpen={onOpen} style={styles.tall}>
        <Tag label={t(problem)} color="#B3261E" style={{ left: 10, bottom: 10 }} />
      </Tile>
      <Tile image={after} label={`${t(result)}, ${title}`} onOpen={onOpen} style={styles.tall}>
        <Tag label={t(result)} color="#1B7448" style={{ left: 10, bottom: 10 }} />
      </Tile>
      <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.center]}>
        <View style={styles.knobStill}><ArrowRight size={20} color={NIGHT} /></View>
      </View>
    </View>
  );
}

function Strip({ photos, title, onOpen }: { photos: PortfolioMedia[]; title: string; onOpen: Open }) {
  if (photos.length === 0) return null;
  const rest = photos.length - 4;
  return (
    <View style={styles.row}>
      {[0, 1, 2, 3].map((index) => {
        const photo = photos[index];
        if (!photo) return <View key={index} style={styles.small} />;
        return (
          <Tile key={photo.id} image={photo} label={photo.caption || title} onOpen={onOpen} style={styles.small}>
            {rest > 0 && index === 3 ? (
              <View style={[StyleSheet.absoluteFill, styles.center, styles.rest]}><Text style={[typography.h3, styles.white]}>+{rest}</Text></View>
            ) : null}
          </Tile>
        );
      })}
    </View>
  );
}

/** Photos keep their own shape, in two columns of about the same height. */
function Album({ photos, title, onOpen }: { photos: PortfolioMedia[]; title: string; onOpen: Open }) {
  const [ratios, setRatios] = useState<Record<string, number>>({});
  const ratio = (photo: PortfolioMedia) => Math.min(1.8, Math.max(0.6, ratios[photo.id] ?? 1));
  const columns: PortfolioMedia[][] = photos.length > 1 ? [[], []] : [[]];
  const heights = columns.map(() => 0);
  for (const photo of photos) {
    const shortest = heights.indexOf(Math.min(...heights));
    columns[shortest].push(photo);
    heights[shortest] += 1 / ratio(photo);
  }
  return (
    <View style={styles.row}>
      {columns.map((column, index) => (
        <View key={index} style={styles.column}>
          {column.map((photo) => (
            <Tile
              key={photo.id}
              image={photo}
              label={photo.caption || title}
              onOpen={onOpen}
              onRatio={(value) => setRatios((known) => (known[photo.id] ? known : { ...known, [photo.id]: value }))}
              style={{ aspectRatio: ratio(photo) }}
            />
          ))}
        </View>
      ))}
    </View>
  );
}

/** One project, drawn the way its trade is judged. */
export function PortfolioCard({ project, actions }: { project: PortfolioProject; actions?: ReactNode }) {
  const { t } = useI18n();
  const { colors } = useTheme();
  const [openId, setOpenId] = useState<string | null>(null);
  const style = project.style ?? 'PHOTOS';
  const { title, link } = project;
  const { pairs, photos } = useMemo(() => splitMedia(project.images ?? []), [project.images]);
  const pictures = [...pairs.flatMap((pair) => [pair.before, pair.after]), ...photos].filter((image) => image.mediaType !== 'VIDEO');
  const facts = factsOf(project.details).map((key) => t(key));
  const open: Open = (image) => (image.mediaType === 'VIDEO' ? openLink(image.url) : setOpenId(image.id));

  const pairViews = pairs.map(({ key, before, after }) => {
    const View_ = style === 'REPAIR' ? Repair : Compare;
    return <View_ key={key} before={before} after={after} title={title} onOpen={open} />;
  });
  const about = project.description ? (
    <Text style={[typography.small, { color: colors.textSecondary }]} numberOfLines={3}>{project.description}</Text>
  ) : null;
  const video = link ? (
    <Button label={t('work.watch')} variant="secondary" size="sm" icon={<Play size={15} color={colors.text} />} onPress={() => openLink(link)} />
  ) : null;
  const words = (
    <View style={styles.words}>
      <Text style={[typography.h3, { color: colors.text }]}>{title}</Text>
      {facts.length ? (
        <View style={styles.facts}>
          {facts.map((fact) => (
            <View key={fact} style={[styles.fact, { backgroundColor: colors.primarySoft }]}>
              <Text style={[typography.caption, { color: colors.primaryDark }]}>{fact}</Text>
            </View>
          ))}
        </View>
      ) : null}
      {about}
      {video}
    </View>
  );
  /** Title and facts in white on the photo. */
  const overlay = (bars?: boolean) => (
    <>
      <Shade />
      <View pointerEvents="box-none" style={styles.overlay}>
        {bars ? (
          <View pointerEvents="none" style={styles.bars}>
            {[14, 26, 34, 20, 30, 12, 24].map((height, index) => <View key={index} style={[styles.bar, { height }]} />)}
          </View>
        ) : null}
        <Text style={[typography.h2, styles.white]} numberOfLines={2}>{title}</Text>
        {facts.length ? <Text style={[typography.small, styles.soft]}>{facts.join(' · ')}</Text> : null}
        {bars && link ? (
          <Press accessibilityRole="button" accessibilityLabel={`${t('work.listen')}: ${title}`} onPress={() => openLink(link)} style={styles.listen}>
            <Play size={17} color={NIGHT} fill={NIGHT} />
            <Text style={[typography.button, { color: NIGHT }]}>{t('work.listen')}</Text>
          </Press>
        ) : null}
      </View>
    </>
  );

  let body: ReactNode;
  if (style === 'EVENT' && photos.length > 0) {
    body = (
      <>
        {pairViews}
        <Tile image={photos[0]} large label={title} onOpen={open} style={styles.poster}>{overlay()}</Tile>
        <Strip photos={photos.slice(1)} title={title} onOpen={open} />
        {about || video ? <View style={styles.words}>{about}{video}</View> : null}
      </>
    );
  } else if (style === 'SHOW') {
    const cover = photos.find((photo) => photo.mediaType !== 'VIDEO');
    body = (
      <>
        <View style={[styles.tile, styles.poster, { backgroundColor: NIGHT }]}>
          {cover ? (
            <Pressable accessibilityRole="button" accessibilityLabel={`${t('ui.open')}: ${title}`} onPress={() => open(cover)} style={StyleSheet.absoluteFill}>
              <Picture image={cover} large />
            </Pressable>
          ) : null}
          {overlay(true)}
        </View>
        <Strip photos={photos.filter((photo) => photo !== cover)} title={title} onOpen={open} />
        {pairViews}
        {about ? <View style={styles.words}>{about}</View> : null}
      </>
    );
  } else if (style === 'MENU') {
    body = (
      <>
        {words}
        {pairViews}
        <View style={styles.menu}>
          {photos.map((photo) => (
            <View key={photo.id} style={styles.dish}>
              <Tile image={photo} label={photo.caption || title} onOpen={open} style={styles.square} />
              {photo.caption ? <Text style={[typography.bodyStrong, { color: colors.text }]} numberOfLines={2}>{photo.caption}</Text> : null}
            </View>
          ))}
        </View>
      </>
    );
  } else if (style === 'ALBUM') {
    body = (
      <>
        {words}
        {pairViews}
        <Album photos={photos} title={title} onOpen={open} />
      </>
    );
  } else {
    body = (
      <>
        {pairViews}
        {pairs.length === 0 && photos[0] ? <Tile image={photos[0]} large label={title} onOpen={open} style={styles.wide} /> : null}
        <Strip photos={pairs.length ? photos : photos.slice(1)} title={title} onOpen={open} />
        {words}
      </>
    );
  }

  return (
    <View style={[styles.card, { backgroundColor: colors.surface }]}>
      {body}
      {actions}
      {openId ? <Viewer images={pictures} openId={openId} title={title} names={pairNames(style)} onClose={() => setOpenId(null)} /> : null}
    </View>
  );
}

function Viewer({ images, openId, title, names, onClose }: {
  images: PortfolioMedia[];
  openId: string;
  title: string;
  names: ReturnType<typeof pairNames>;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const reducedMotion = useReducedMotion();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const first = Math.max(0, images.findIndex((image) => image.id === openId));
  const [index, setIndex] = useState(first);
  const active = images[index] ?? images[0];
  const pictureHeight = Math.round(height * 0.68);
  const role = active?.beforeAfterRole ? t(names[active.beforeAfterRole === 'BEFORE' ? 0 : 1]) : null;
  return (
    <Modal visible transparent animationType={reducedMotion ? 'none' : 'fade'} presentationStyle="overFullScreen" statusBarTranslucent onRequestClose={onClose}>
      <View style={styles.viewer}>
        <View style={[styles.viewerTop, { paddingTop: insets.top + spacing.sm }]}>
          <Text style={[typography.small, styles.soft]}>{index + 1} / {images.length}</Text>
          <Press accessibilityRole="button" accessibilityLabel={t('common.close')} onPress={onClose} style={styles.viewerClose}>
            <X size={20} color="#FFFFFF" />
          </Press>
        </View>
        <FlatList
          data={images}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          initialScrollIndex={first}
          getItemLayout={(_, item) => ({ length: width, offset: width * item, index: item })}
          keyExtractor={(image) => image.id}
          style={{ height: pictureHeight, flexGrow: 0 }}
          onMomentumScrollEnd={(event) => setIndex(Math.min(Math.max(Math.round(event.nativeEvent.contentOffset.x / width), 0), images.length - 1))}
          renderItem={({ item }) => (
            <Photo uri={item.url} width={1200} style={{ width, height: pictureHeight }} contentFit="contain" transition={150} />
          )}
        />
        <View style={[styles.viewerWords, { paddingBottom: insets.bottom + spacing.xl }]}>
          <Text style={[typography.h3, styles.white]}>{active?.caption || title}</Text>
          {role ? <Text style={[typography.small, styles.soft]}>{role}</Text> : null}
        </View>
      </View>
    </Modal>
  );
}

/** Everything a provider shows, one service at a time if there are several. */
export function PortfolioGallery({ projects }: { projects: PortfolioProject[] }) {
  const { t } = useI18n();
  const [service, setService] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  const services = [...new Map(projects.flatMap(({ service: item }) => (item ? [[item.id, item.name] as const] : [])))];
  const chosen = service ? projects.filter((project) => project.service?.id === service) : projects;
  const shown = all ? chosen : chosen.slice(0, FIRST);
  return (
    <View style={styles.list}>
      {services.length > 1 ? (
        <View style={styles.facts}>
          <Chip label={t('common.all')} selected={!service} onPress={() => setService(null)} />
          {services.map(([id, name]) => <Chip key={id} label={name} selected={service === id} onPress={() => setService(id)} />)}
        </View>
      ) : null}
      {shown.map((project) => <PortfolioCard key={project.id} project={project} />)}
      {shown.length < chosen.length ? <Button label={`${t('work.showAll')} (${chosen.length})`} variant="secondary" onPress={() => setAll(true)} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: spacing.lg },
  card: { borderRadius: radius.xl, padding: spacing.md, gap: GAP },
  words: { gap: spacing.sm, paddingHorizontal: spacing.xs, paddingVertical: spacing.sm, alignItems: 'flex-start' },
  facts: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  fact: { borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: 5 },
  center: { alignItems: 'center', justifyContent: 'center' },
  white: { color: '#FFFFFF' },
  soft: { color: 'rgba(255,255,255,0.88)' },
  row: { flexDirection: 'row', gap: GAP },
  column: { flex: 1, gap: GAP },
  tile: { borderRadius: radius.lg, overflow: 'hidden' },
  wide: { aspectRatio: 4 / 3 },
  tall: { flex: 1, aspectRatio: 0.72 },
  small: { flex: 1, aspectRatio: 1, borderRadius: radius.md },
  square: { aspectRatio: 1 },
  poster: { aspectRatio: 0.95 },
  rest: { backgroundColor: 'rgba(23,24,26,0.62)' },
  menu: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: spacing.lg },
  dish: { width: '48.5%', gap: spacing.sm },
  tag: { position: 'absolute', borderRadius: radius.pill, paddingHorizontal: 11, paddingVertical: 5 },
  play: { width: 44, height: 44, borderRadius: 22, backgroundColor: SUN, alignItems: 'center', justifyContent: 'center' },
  reveal: { position: 'absolute', left: 0, top: 0, bottom: 0, overflow: 'hidden' },
  line: { position: 'absolute', top: 0, bottom: 0, width: 3, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center' },
  knob: { width: 46, height: 46, marginHorizontal: -22, borderRadius: 23, backgroundColor: SUN, alignItems: 'center', justifyContent: 'center' },
  knobStill: { width: 42, height: 42, borderRadius: 21, backgroundColor: SUN, alignItems: 'center', justifyContent: 'center' },
  expand: { position: 'absolute', right: 10, top: 10, width: hit.min, height: hit.min, borderRadius: hit.min / 2, backgroundColor: 'rgba(23,24,26,0.72)', alignItems: 'center', justifyContent: 'center' },
  overlay: { position: 'absolute', left: spacing.lg, right: spacing.lg, bottom: spacing.lg, gap: spacing.xs },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 4, height: 38 },
  bar: { width: 5, borderRadius: 3, backgroundColor: SUN },
  listen: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: spacing.sm, minHeight: 48, paddingHorizontal: spacing.xl, marginTop: spacing.sm, borderRadius: radius.pill, backgroundColor: SUN },
  viewer: { flex: 1, backgroundColor: 'rgba(15,16,18,0.97)', justifyContent: 'space-between' },
  viewerTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.lg },
  viewerClose: { width: hit.min, height: hit.min, borderRadius: hit.min / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.16)' },
  viewerWords: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, gap: spacing.xs, minHeight: 84 },
});
