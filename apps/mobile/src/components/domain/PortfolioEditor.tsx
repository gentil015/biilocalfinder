import { useMutation } from '@tanstack/react-query';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useState, type ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { ImagePlus, Play, Plus, X } from '@/src/components/icons';
import { BottomSheet } from '@/src/components/ui/BottomSheet';
import { Button } from '@/src/components/ui/Button';
import { Chip } from '@/src/components/ui/Chip';
import { ConfirmDialog } from '@/src/components/ui/ConfirmDialog';
import { Fold } from '@/src/components/ui/Fold';
import { Input } from '@/src/components/ui/Input';
import { Notice } from '@/src/components/ui/Notice';
import { Press } from '@/src/components/ui/Press';
import { Text } from '@/src/components/ui/Typography';
import { useI18n } from '@/src/i18n';
import { filesApi, type PickedFile } from '@/src/services/api/endpoints/files';
import { parityProviderApi } from '@/src/services/api/endpoints/parity-provider';
import { toApiError } from '@/src/services/api/errors';
import { useTheme } from '@/src/theme/ThemeProvider';
import { hit, radius, spacing, typography } from '@/src/theme/metrics';
import { dayInput, dayToIso } from '@/src/utils/day-input';
import {
  draftPhotos,
  draftProblem,
  fieldText,
  newKey,
  optionText,
  pairNames,
  saveDraft,
  toDraft,
  usesPairs,
  type Draft,
  type DraftPhoto,
  type PortfolioProject,
  type PortfolioStyles,
} from '@/src/utils/portfolio';

type Photo = DraftPhoto<PickedFile>;
type Work = Draft<PickedFile>;

const isoToDay = (value: string) => value.split('-').reverse().join('/');

/** A place for a photo: tap it to choose, tap the cross to empty it. */
function Slot({ photo, label, tag, onAdd, onRemove, style }: {
  photo?: Photo;
  label: string;
  tag?: boolean;
  onAdd?: () => void;
  onRemove?: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const { t } = useI18n();
  const { colors } = useTheme();
  if (!photo) {
    return (
      <Press accessibilityRole="button" accessibilityLabel={label} onPress={onAdd} style={[styles.slot, styles.empty, { borderColor: colors.primary, backgroundColor: colors.primarySoft }, style]}>
        <ImagePlus size={24} color={colors.primaryDark} />
        <Text style={[typography.small, styles.middle, { color: colors.primaryDark, fontWeight: '700' }]}>{label}</Text>
      </Press>
    );
  }
  return (
    <View style={[styles.slot, { backgroundColor: photo.kind === 'VIDEO' ? colors.night : colors.surfaceMuted }, style]}>
      {photo.kind === 'VIDEO' ? (
        <View style={[StyleSheet.absoluteFill, styles.center]}><Play size={26} color="#FFFFFF" /></View>
      ) : (
        <Image source={{ uri: photo.url }} accessibilityLabel={label} style={StyleSheet.absoluteFill} contentFit="cover" />
      )}
      {tag ? (
        <View pointerEvents="none" style={styles.tag}><Text style={[typography.eyebrow, styles.white]}>{label}</Text></View>
      ) : null}
      <Press accessibilityRole="button" accessibilityLabel={`${t('work.removePhoto')}: ${label}`} onPress={onRemove} style={styles.remove}>
        <View style={styles.cross}><X size={16} color="#FFFFFF" /></View>
      </Press>
    </View>
  );
}

function Step({ title, children }: { title: string; children: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={styles.step}>
      <Text accessibilityRole="header" style={[typography.bodyStrong, { color: colors.text }]}>{title}</Text>
      {children}
    </View>
  );
}

/**
 * One short form for adding and changing a job. It asks for what the trade
 * needs: photos first, then a few taps. Nothing but a photo is required.
 */
export function PortfolioEditor({ project, serviceId, styles: trades, room, onClose, onPlans }: {
  project: PortfolioProject | null;
  serviceId: string;
  styles: PortfolioStyles;
  room: { images: number | null; videos: number | null };
  onClose: (changed: boolean) => void;
  onPlans: () => void;
}) {
  const { t } = useI18n();
  const { colors } = useTheme();
  const [draft, setDraft] = useState<Work>(() => toDraft(project, serviceId));
  const [day, setDay] = useState(() => isoToDay(draft.date));
  const [touched, setTouched] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [full, setFull] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);

  const service = trades.services.find((item) => item.serviceId === draft.serviceId);
  const guide = service ?? trades.other;
  const asked = Boolean(draft.serviceId) || trades.services.length === 0;
  const [first, second] = pairNames(guide.style);

  const say = (message: string | null, noRoom = false) => {
    setError(message);
    setFull(noRoom);
  };
  const change = (next: Partial<Work>) => {
    setTouched(true);
    say(null);
    setDraft((now) => ({ ...now, ...next }));
  };

  // Photos taken out of a saved job give their place back once it is saved.
  const left = (kind: Photo['kind']) => {
    const total = kind === 'IMAGE' ? room.images : room.videos;
    if (total === null) return Infinity;
    const freed = (project?.images ?? []).filter((image) => draft.removed.includes(image.id) && (image.mediaType ?? 'IMAGE') === kind).length;
    return total + freed - draftPhotos(draft).filter((photo) => !photo.id && photo.kind === kind).length;
  };
  const videos = left('VIDEO') > 0;
  const dropped = (photo?: Photo) => (photo?.id ? [...draft.removed, photo.id] : draft.removed);

  const pick = async (many: boolean): Promise<Photo[]> => {
    const places = { IMAGE: left('IMAGE'), VIDEO: many ? left('VIDEO') : 0 };
    if (places.IMAGE <= 0 && places.VIDEO <= 0) {
      say(t('work.full'), true);
      return [];
    }
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: many && videos ? ['images', 'videos'] : ['images'],
        allowsMultipleSelection: many,
        selectionLimit: many ? Math.min(10, places.IMAGE + places.VIDEO) : 1,
        quality: 0.7,
      });
      if (result.canceled) return [];
      const kept = result.assets
        .map((asset): Photo => {
          const kind = asset.type === 'video' ? 'VIDEO' : 'IMAGE';
          return {
            key: newKey(),
            url: asset.uri,
            kind,
            caption: '',
            file: { uri: asset.uri, name: asset.fileName ?? undefined, type: asset.mimeType ?? (kind === 'VIDEO' ? 'video/mp4' : 'image/jpeg') },
          };
        })
        .filter((photo) => places[photo.kind]-- > 0);
      // `change` clears messages, so this one is shown after it.
      if (kept.length < result.assets.length) setTimeout(() => say(t('work.full'), true), 0);
      return kept;
    } catch (problem) {
      say(toApiError(problem).message);
      return [];
    }
  };
  const addPhotos = async () => {
    const picked = await pick(true);
    if (picked.length) change({ photos: [...draft.photos, ...picked] });
  };

  const pairs: Work['pairs'] = usesPairs(guide.style) && draft.pairs.length === 0 ? [{ key: 'first' }] : draft.pairs;
  const setHalf = (key: string, half: 'before' | 'after', photo?: Photo) => {
    const old = draft.pairs.find((pair) => pair.key === key);
    const next = { ...(old ?? { key: newKey() }), [half]: photo };
    const list = old ? draft.pairs.map((pair) => (pair === old ? next : pair)) : [...draft.pairs, next];
    change({ pairs: list.filter((pair) => pair.before || pair.after), removed: dropped(old?.[half]) });
  };
  const pickHalf = async (key: string, half: 'before' | 'after') => {
    const [photo] = await pick(false);
    if (photo) setHalf(key, half, photo);
  };

  const toggle = (key: string, option: string, max: number) => {
    const now = draft.details[key] ?? [];
    const next = now.includes(option) ? now.filter((item) => item !== option) : max === 1 ? [option] : [...now, option].slice(-max);
    change({ details: { ...draft.details, [key]: next } });
  };

  const save = useMutation({
    mutationFn: () =>
      saveDraft(
        draft,
        guide,
        service?.name ?? t('work.myWork'),
        {
          upload: (file, kind) => (kind === 'VIDEO' ? filesApi.uploadVideo(file) : filesApi.uploadImage(file)),
          create: parityProviderApi.createPortfolio,
          update: parityProviderApi.updatePortfolio,
          addImage: parityProviderApi.addPortfolioImage,
          nameImage: parityProviderApi.namePortfolioImage,
          removeImage: parityProviderApi.deletePortfolioImage,
        },
        (done, total) => setProgress(`${t('work.sending')} ${done}/${total}`),
      ),
    onSuccess: () => onClose(true),
    onError: (problem) => {
      const { status, message } = toApiError(problem);
      setDraft({ ...draft });
      say(status ? message : t('work.stopped'));
    },
    onSettled: () => setProgress(null),
  });
  const submit = () => {
    const problem = draftProblem(draft, guide);
    if (problem) say(t(problem === 'empty' ? 'work.empty' : 'work.halfPair'));
    else if (day && !draft.date) say(t('provider.error.dateFormat'));
    else {
      say(null);
      save.mutate();
    }
  };

  // A job that was partly sent is already on the list.
  const leave = () => onClose(Boolean(draft.id) && touched);
  const close = () => {
    if (save.isPending) return;
    if (touched) setLeaving(true);
    else leave();
  };

  const linkInput = (
    <Input
      label={t('work.link')}
      value={draft.link}
      onChangeText={(link) => change({ link })}
      placeholder="https://youtu.be/…"
      hint={t('work.linkHint')}
      autoCapitalize="none"
      maxLength={500}
    />
  );

  // One window at a time: phones do not stack two reliably.
  if (leaving) {
    return (
      <ConfirmDialog
        visible
        title={t('work.leaveTitle')}
        message={t('work.leaveBody')}
        confirmLabel={t('work.leave')}
        cancelLabel={t('work.stay')}
        onConfirm={leave}
        onCancel={() => setLeaving(false)}
      />
    );
  }

  return (
    <BottomSheet
      visible
      title={t(project ? 'work.editJob' : 'work.showJob')}
      onClose={close}
      footer={
        asked ? (
          <View style={styles.step}>
            <Notice message={error} tone={full ? 'warning' : 'error'} />
            {full ? <Button label={t('work.seePlans')} variant="secondary" onPress={onPlans} fullWidth /> : null}
            <Button
              label={save.isPending ? (progress ?? t('work.saving')) : t(project ? 'provider.services.saveChanges' : 'work.publish')}
              onPress={submit}
              disabled={save.isPending}
              fullWidth
            />
          </View>
        ) : undefined
      }
    >
      <View style={[styles.form, save.isPending && styles.busy]} pointerEvents={save.isPending ? 'none' : 'auto'}>
        {trades.services.length > 1 || (trades.services.length > 0 && project && !service) ? (
          <Step title={t('catalog.service')}>
            <View style={styles.chips}>
              {trades.services.map((item) => (
                <Chip key={item.serviceId} label={item.name} selected={draft.serviceId === item.serviceId} onPress={() => change({ serviceId: item.serviceId })} />
              ))}
            </View>
          </Step>
        ) : null}

        {asked ? (
          <>
            <Text style={[typography.body, { color: colors.textSecondary }]}>{t(`work.hint.${guide.style}`)}</Text>
            {guide.style === 'SHOW' ? linkInput : null}

            {pairs.map((pair, index) => (
              <View key={index} style={styles.pair}>
                <Slot tag photo={pair.before} label={t(first)} onAdd={() => void pickHalf(pair.key, 'before')} onRemove={() => setHalf(pair.key, 'before')} style={styles.half} />
                <Slot tag photo={pair.after} label={t(second)} onAdd={() => void pickHalf(pair.key, 'after')} onRemove={() => setHalf(pair.key, 'after')} style={styles.half} />
              </View>
            ))}
            {usesPairs(guide.style) && pairs.every((pair) => pair.before && pair.after) ? (
              <Button label={t('work.addPair')} variant="ghost" size="sm" icon={<Plus size={17} color={colors.primaryDark} />} onPress={() => change({ pairs: [...draft.pairs, { key: newKey() }] })} />
            ) : null}

            <Step title={t(`work.photos.${guide.style}`)}>
              <View style={styles.photos}>
                {draft.photos.map((photo, index) => {
                  const label = `${t(photo.kind === 'VIDEO' ? 'ui.video' : 'messaging.photo')} ${index + 1}`;
                  const slot = (style: ViewStyle) => (
                    <Slot
                      key={photo.key}
                      photo={photo}
                      label={label}
                      onRemove={() => change({ photos: draft.photos.filter((item) => item !== photo), removed: dropped(photo) })}
                      style={style}
                    />
                  );
                  if (guide.style !== 'MENU') return slot(guide.style === 'EVENT' && index === 0 ? styles.cover : styles.third);
                  return (
                    <View key={photo.key} style={[styles.dish, { backgroundColor: colors.surfaceAlt }]}>
                      {slot(styles.dishPhoto)}
                      <Input
                        label={t('work.dish')}
                        value={photo.caption}
                        maxLength={80}
                        onChangeText={(caption) => change({ photos: draft.photos.map((item) => (item === photo ? { ...item, caption } : item)) })}
                        containerStyle={styles.fill}
                      />
                    </View>
                  );
                })}
                <Slot label={t(videos ? 'work.addPhotosVideo' : 'requests.simple.addPhotos')} onAdd={() => void addPhotos()} style={draft.photos.length ? styles.third : styles.firstPhoto} />
              </View>
            </Step>

            {guide.fields.map(({ key, options, max }) => {
              const title = fieldText(key);
              return title ? (
                <Step key={key} title={t(title)}>
                  <View style={styles.chips}>
                    {options.map((option) => {
                      const label = optionText(option);
                      return label ? <Chip key={option} label={t(label)} selected={Boolean(draft.details[key]?.includes(option))} onPress={() => toggle(key, option, max)} /> : null;
                    })}
                  </View>
                </Step>
              ) : null;
            })}

            <Fold title={t('work.addWords')}>
              <Input label={t('work.jobName')} value={draft.title} maxLength={120} onChangeText={(title) => change({ title })} placeholder={service?.name ?? t('work.myWork')} />
              <Input label={t('work.whatDone')} value={draft.description} onChangeText={(description) => change({ description })} multiline numberOfLines={3} />
              <Input
                label={t('work.when')}
                value={day}
                onChangeText={(value) => {
                  const next = dayInput(value);
                  setDay(next);
                  change({ date: dayToIso(next) ?? '' });
                }}
                placeholder="31/12/2026"
                keyboardType="number-pad"
                maxLength={10}
              />
              {guide.link && guide.style !== 'SHOW' ? linkInput : null}
            </Fold>
          </>
        ) : null}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.xl },
  busy: { opacity: 0.55 },
  step: { gap: spacing.md },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  pair: { flexDirection: 'row', gap: spacing.sm },
  half: { flex: 1, aspectRatio: 0.95 },
  photos: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  third: { width: '31%', aspectRatio: 1 },
  cover: { width: '100%', aspectRatio: 16 / 10 },
  firstPhoto: { width: '100%', height: 130 },
  dish: { width: '100%', flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.sm, borderRadius: radius.lg },
  dishPhoto: { width: 92, height: 92 },
  fill: { flex: 1 },
  slot: { borderRadius: radius.lg, overflow: 'hidden' },
  empty: { borderWidth: 2, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center', gap: spacing.sm, padding: spacing.xs },
  middle: { textAlign: 'center' },
  center: { alignItems: 'center', justifyContent: 'center' },
  white: { color: '#FFFFFF' },
  tag: { position: 'absolute', left: 10, bottom: 10, borderRadius: radius.pill, backgroundColor: '#0B1B30', paddingHorizontal: 11, paddingVertical: 5 },
  remove: { position: 'absolute', right: 0, top: 0, width: hit.min, height: hit.min, alignItems: 'center', justifyContent: 'center' },
  cross: { width: 30, height: 30, borderRadius: 15, backgroundColor: 'rgba(11,27,48,0.85)', alignItems: 'center', justifyContent: 'center' },
});
