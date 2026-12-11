import { useI18n } from '@/src/i18n';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import type { ImagePickerAsset } from 'expo-image-picker';
import {
  ArrowRight,
  BriefcaseBusiness,
  Check,
  Circle,
  Film,
  GraduationCap,
  ImagePlus,
  Images,
  MapPin,
  Pencil,
  Trash2,
} from '@/src/components/icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, StyleSheet, Switch, View } from 'react-native';
import { Text } from '@/src/components/ui/Typography';
import { AppScreenHeader } from '@/src/components/ui/AppScreenHeader';
import { Badge } from '@/src/components/ui/Badges';
import { BottomSheet } from '@/src/components/ui/BottomSheet';
import { Button } from '@/src/components/ui/Button';
import { Card, SectionHeader } from '@/src/components/ui/Card';
import { Chip } from '@/src/components/ui/Chip';
import { ConfirmDialog } from '@/src/components/ui/ConfirmDialog';
import { IconButton } from '@/src/components/ui/IconButton';
import { Input } from '@/src/components/ui/Input';
import { MenuRow } from '@/src/components/ui/MenuRow';
import { Notice, type NoticeTone } from '@/src/components/ui/Notice';
import { Screen } from '@/src/components/ui/Screen';
import { SearchableChips } from '@/src/components/ui/SearchableChips';
import { Skeleton } from '@/src/components/ui/Skeleton';
import { EmptyState, ErrorState } from '@/src/components/ui/States';
import { useToast } from '@/src/components/ui/Toast';
import { queryKeys, useOfferings, useSubscriptionUsage } from '@/src/hooks/queries';
import { filesApi } from '@/src/services/api/endpoints/files';
import {
  parityProviderApi,
  type CreatePortfolioDto,
  type PortfolioImage,
  type PortfolioItem,
  type UpdatePortfolioDto,
} from '@/src/services/api/endpoints/parity-provider';
import { toApiError } from '@/src/services/api/errors';
import { useTheme } from '@/src/theme/ThemeProvider';
import { radius, spacing, typography } from '@/src/theme/metrics';

const PORTFOLIOS_KEY = ['provider', 'parity', 'portfolios'] as const;

interface MediaUpload {
  portfolioId: string;
  assets: ImagePickerAsset[];
  kind: 'IMAGE' | 'VIDEO';
  pair: boolean;
}

interface ProjectErrors {
  title?: string;
  projectDate?: string;
}

type PendingDelete =
  | { kind: 'project'; id: string; title: string }
  | { kind: 'image'; id: string; mediaType: 'IMAGE' | 'VIDEO' };

function toFile(asset: ImagePickerAsset, kind: 'IMAGE' | 'VIDEO') {
  return {
    uri: asset.uri,
    name: asset.fileName ?? undefined,
    type: asset.mimeType ?? (kind === 'VIDEO' ? 'video/mp4' : 'image/jpeg'),
  };
}

function groupMedia(images: PortfolioImage[]) {
  const pairs = new Map<string, PortfolioImage[]>();
  for (const image of images) {
    if (!image.beforeAfterGroup || !image.beforeAfterRole) continue;
    const group = pairs.get(image.beforeAfterGroup) ?? [];
    group.push(image);
    pairs.set(image.beforeAfterGroup, group);
  }
  const pairedIds = new Set<string>();
  const groups = Array.from(pairs.values())
    .filter((group) => group.length > 1)
    .map((group) => {
      const ordered = group
        .slice()
        .sort((a, b) => (a.beforeAfterRole === 'BEFORE' ? -1 : 1) - (b.beforeAfterRole === 'BEFORE' ? -1 : 1));
      ordered.forEach((image) => pairedIds.add(image.id));
      return ordered;
    });
  return { groups, singles: images.filter((image) => !pairedIds.has(image.id)) };
}

export default function ProviderPortfolioScreen() {
  const { t } = useI18n();
  const router = useRouter();
  const queryClient = useQueryClient();
  const theme = useTheme();
  const { colors } = theme;
  const { showToast } = useToast();
  const portfolios = useQuery({ queryKey: PORTFOLIOS_KEY, queryFn: () => parityProviderApi.portfolios() });
  const offerings = useOfferings();
  const usage = useSubscriptionUsage();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [serviceId, setServiceId] = useState('');
  const [projectDate, setProjectDate] = useState('');
  const [errors, setErrors] = useState<ProjectErrors>({});
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editServiceId, setEditServiceId] = useState('');
  const [editProjectDate, setEditProjectDate] = useState('');
  const [editPair, setEditPair] = useState(false);
  const [editErrors, setEditErrors] = useState<ProjectErrors>({});
  const [pairPortfolioId, setPairPortfolioId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ message: string; tone: NoticeTone } | null>(null);
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null);

  const invalidate = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: PORTFOLIOS_KEY }),
      queryClient.invalidateQueries({ queryKey: queryKeys.subscriptionUsage }),
    ]);
  };

  const create = useMutation({
    mutationFn: (dto: CreatePortfolioDto) => parityProviderApi.createPortfolio(dto),
    onSuccess: async () => {
      await invalidate();
      setTitle('');
      setDescription('');
      setServiceId('');
      setProjectDate('');
      setNotice(null);
      showToast(t("ui.project-added-to-your-portfolio"), 'success');
    },
    onError: (error) => setNotice({ message: toApiError(error).message, tone: 'error' }),
  });

  const update = useMutation({
    mutationFn: ({ id, dto }: { id: string; dto: UpdatePortfolioDto }) => parityProviderApi.updatePortfolio(id, dto),
    onSuccess: async () => {
      await invalidate();
      setEditingId(null);
      setNotice(null);
      showToast(t("ui.project-updated"), 'success');
    },
    onError: (error) => setNotice({ message: toApiError(error).message, tone: 'error' }),
  });

  const remove = useMutation({
    mutationFn: (id: string) => parityProviderApi.deletePortfolio(id),
    onSuccess: async () => {
      await invalidate();
      setNotice(null);
      showToast(t("ui.project-removed"), 'success');
    },
    onError: (error) => setNotice({ message: toApiError(error).message, tone: 'error' }),
  });

  const upload = useMutation({
    mutationFn: async ({ portfolioId, assets, kind, pair }: MediaUpload) => {
      const group = pair && assets.length === 2 ? `${Date.now()}-${Math.random().toString(36).slice(2)}` : undefined;
      for (const [index, asset] of assets.entries()) {
        const uploaded =
          kind === 'VIDEO'
            ? await filesApi.uploadVideo(toFile(asset, kind))
            : await filesApi.uploadImage(toFile(asset, kind));
        await parityProviderApi.addPortfolioImage(portfolioId, {
          url: uploaded.url,
          storageKey: uploaded.key,
          mediaType: kind,
          beforeAfterRole: group ? (index === 0 ? 'BEFORE' : 'AFTER') : undefined,
          beforeAfterGroup: group,
        });
      }
    },
    onSuccess: async () => {
      await invalidate();
      setPairPortfolioId(null);
      setNotice(null);
      showToast(t("ui.media-added-to-your-portfolio"), 'success');
    },
    onError: (error) => setNotice({ message: toApiError(error).message, tone: 'error' }),
  });

  const removeImage = useMutation({
    mutationFn: (id: string) => parityProviderApi.deletePortfolioImage(id),
    onSuccess: async () => {
      await invalidate();
      setNotice(null);
      showToast(t("ui.media-removed"), 'success');
    },
    onError: (error) => setNotice({ message: toApiError(error).message, tone: 'error' }),
  });

  const submit = () => {
    const name = title.trim();
    const date = projectDate.trim();
    const nextErrors: ProjectErrors = {};
    if (name.length === 0) nextErrors.title = t('provider.error.projectTitle');
    if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) nextErrors.projectDate = t('provider.error.dateFormat');
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      setNotice({ message: t("ui.check-the-highlighted-fields-before-2"), tone: 'warning' });
      return;
    }
    create.mutate({
      title: name,
      description: description.trim() || undefined,
      serviceId: serviceId || undefined,
      projectDate: date || undefined,
    });
  };

  const openEdit = (project: PortfolioItem) => {
    setEditingId(project.id);
    setEditTitle(project.title ?? '');
    setEditDescription(project.description ?? '');
    setEditServiceId(project.service?.id ?? (project as { serviceId?: string | null }).serviceId ?? '');
    setEditProjectDate(project.projectDate ? project.projectDate.slice(0, 10) : '');
    setEditPair(pairPortfolioId === project.id || project.images.some((image) => Boolean(image.beforeAfterRole)));
    setEditErrors({});
    setNotice(null);
  };

  const closeEdit = () => {
    setEditingId(null);
    setEditErrors({});
  };

  const submitEdit = () => {
    if (!editingId) return;
    const name = editTitle.trim();
    const date = editProjectDate.trim();
    const nextErrors: ProjectErrors = {};
    if (name.length === 0) nextErrors.title = t('provider.error.projectTitle');
    if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) nextErrors.projectDate = t('provider.error.dateFormat');
    setEditErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;
    setPairPortfolioId((current) => (editPair ? editingId : current === editingId ? null : current));
    update.mutate({
      id: editingId,
      dto: {
        title: name,
        description: editDescription.trim(),
        serviceId: editServiceId || undefined,
        projectDate: date || undefined,
      },
    });
  };

  const pickMedia = async (portfolioId: string, kind: 'IMAGE' | 'VIDEO', pair: boolean) => {
    const usageData = usage.data;
    const planName = usageData?.plan?.name ?? t('ui.free');
    const imageSlots = usageData?.remainingPortfolioImageSlots ?? null;
    const videoSlots = usageData?.remainingPortfolioVideoSlots ?? null;
    const videoLimit = usageData?.maxPortfolioVideos ?? null;

    if (kind === 'IMAGE' && usageData && imageSlots != null) {
      const needed = pair ? 2 : 1;
      if (imageSlots < needed) {
        setNotice({
          message: t('ui.portfolio-image-limit-reached', {
            plan: planName,
            limit: usageData.maxPortfolioImages ?? 0,
          }),
          tone: 'warning',
        });
        return;
      }
    }
    if (kind === 'VIDEO' && usageData) {
      if (videoLimit === 0) {
        setNotice({
          message: t('ui.portfolio-videos-unavailable', { plan: planName }),
          tone: 'warning',
        });
        return;
      }
      if (videoSlots != null && videoSlots <= 0) {
        setNotice({
          message: t('ui.portfolio-video-limit-reached', { plan: planName, limit: videoLimit ?? 0 }),
          tone: 'warning',
        });
        return;
      }
    }

    if (pair && kind === 'IMAGE') {
      setNotice({ message: t("ui.choose-exactly-2-photos-to"), tone: 'info' });
    } else {
      setNotice(null);
    }
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: kind === 'VIDEO' ? ['videos'] : ['images'],
        allowsMultipleSelection: kind === 'IMAGE',
        selectionLimit: kind === 'VIDEO' ? 1 : pair ? 2 : imageSlots != null ? Math.max(1, Math.min(5, imageSlots)) : 5,
        quality: kind === 'VIDEO' ? undefined : 0.7,
      });
      if (result.canceled || result.assets.length === 0) return;
      if (kind === 'VIDEO' && result.assets.length !== 1) {
        setNotice({ message: t("ui.choose-one-video-at-a"), tone: 'warning' });
        return;
      }
      if (pair && result.assets.length !== 2) {
        setNotice({ message: t("ui.a-before-after-pair-needs"), tone: 'warning' });
        return;
      }
      if (kind === 'IMAGE' && imageSlots != null && result.assets.length > imageSlots) {
        setNotice({ message: t('ui.only-n-slots-remain', { count: imageSlots }), tone: 'warning' });
        return;
      }
      upload.mutate({ portfolioId, assets: result.assets, kind, pair: pair && kind === 'IMAGE' });
    } catch (error) {
      setNotice({ message: toApiError(error).message, tone: 'error' });
    }
  };

  const confirmDelete = () => {
    if (!pendingDelete) return;
    const target = pendingDelete;
    setPendingDelete(null);
    if (target.kind === 'project') remove.mutate(target.id);
    else removeImage.mutate(target.id);
  };

  const projects = portfolios.data ?? [];
  const offeringsData = offerings.data ?? [];
  const usageData = usage.data;
  const planName = usageData?.plan?.name ?? t('ui.free');
  const loadedMedia = projects.flatMap((project) => project.images ?? []);
  const imageCount = usageData?.portfolioImages ?? loadedMedia.filter((image) => image.mediaType === 'IMAGE').length;
  const videoCount = usageData?.portfolioVideos ?? loadedMedia.filter((image) => image.mediaType === 'VIDEO').length;
  const imageLimit = usageData?.maxPortfolioImages ?? null;
  const videoLimit = usageData?.maxPortfolioVideos ?? null;
  const imagesFull = usageData != null && imageLimit != null && imageCount >= imageLimit;
  const videosFull = usageData != null && videoLimit != null && videoCount >= videoLimit;
  const videosUnavailable = usageData != null && videoLimit === 0;
  const needsUpgrade = imagesFull || videosFull || videosUnavailable;

  const renderMedia = (image: PortfolioImage, showRemove = true) => (
    <View key={image.id} style={styles.mediaWrap}>
      {image.mediaType === 'IMAGE' ? (
        <Image source={{ uri: image.url }} style={styles.media} contentFit="cover" cachePolicy="memory-disk" />
      ) : (
        <View style={[styles.media, { backgroundColor: colors.surfaceMuted, alignItems: 'center', justifyContent: 'center' }]}>
          <Film size={24} color={colors.textMuted} />
        </View>
      )}
      {image.beforeAfterRole ? <Badge label={image.beforeAfterRole === 'BEFORE' ? t("ui.before") : t("ui.after")} tone="accent" /> : null}
      {showRemove ? (
        <IconButton
          icon={<Trash2 size={12} />}
          label={t("ui.remove-media")}
          variant="ghost"
          tone="danger"
          size={theme.hit.compact}
          disabled={removeImage.isPending}
          onPress={() => setPendingDelete({ kind: 'image', id: image.id, mediaType: image.mediaType })}
        />
      ) : null}
    </View>
  );

  return (
    <Screen
      contentStyle={{ gap: theme.spacing.lg, paddingBottom: theme.spacing.xxl }}
      refreshControl={
        <RefreshControl
          refreshing={portfolios.isFetching || usage.isFetching}
          onRefresh={() => {
            void portfolios.refetch();
            void usage.refetch();
          }}
        />
      }
    >
      <AppScreenHeader eyebrow={t("ui.provider-tools")} title={t("ui.portfolio")} subtitle={t("ui.show-clients-your-real-work")} />

      <Card variant="elevated">
        <View style={styles.formGroup}>
          <Text style={[typography.eyebrow, { color: colors.primary }]}>{t("ui.project-details")}</Text>
          <Input
            label={t("ui.project-title")}
            value={title}
            onChangeText={setTitle}
            placeholder={t("ui.e-g-kitchen-renovation")}
            error={errors.title}
          />
          <Input
            label={t("provider.services.descriptionLabel")}
            value={description}
            onChangeText={setDescription}
            placeholder={t("ui.what-did-the-job-involve")}
            multiline
            numberOfLines={3}
          />
        </View>
        <View style={styles.formGroup}>
          <Text style={[typography.eyebrow, { color: colors.primary }]}>{t("ui.date-and-service")}</Text>
          <Input
            label={t("ui.project-date")}
            value={projectDate}
            onChangeText={setProjectDate}
            placeholder="YYYY-MM-DD"
            hint={t("ui.optional-use-yyyy-mm-dd")}
            error={errors.projectDate}
          />
          {offeringsData.length ? (
            <View style={{ gap: theme.spacing.sm }}>
              <Text style={[typography.bodyStrong, { color: colors.text }]}>{t("catalog.service")}</Text>
              <SearchableChips
                options={offeringsData.map((offering) => ({
                  id: offering.service?.id ?? offering.serviceId,
                  label: offering.title ?? offering.service?.name ?? t("catalog.service"),
                }))}
                selectedIds={serviceId ? [serviceId] : []}
                onSelect={setServiceId}
                onClear={() => setServiceId('')}
                clearLabel={t("ui.no-service")}
                placeholder={t("provider.services.searchPlaceholder")}
                emptyLabel={t("provider.services.emptySearch")}
              />
            </View>
          ) : null}
        </View>
        <Button label={t("ui.add-project")} onPress={submit} loading={create.isPending} fullWidth />
      </Card>

      <Notice message={notice?.message ?? null} tone={notice?.tone ?? 'info'} />

      {usageData ? (
        <Card variant="muted">
          <SectionHeader title={t('ui.portfolio-media')} subtitle={planName} />
          <View style={styles.quotaRow}>
            <View style={[styles.quotaBox, { backgroundColor: colors.surfaceAlt }]}>
              <Text style={[typography.caption, { color: colors.textMuted }]}>{t('ui.portfolio-photos')}</Text>
              <Text style={[typography.bodyStrong, { color: colors.text }]}>
                {imageCount} / {imageLimit == null ? t('ui.unlimited') : imageLimit}
              </Text>
            </View>
            <View style={[styles.quotaBox, { backgroundColor: colors.surfaceAlt }]}>
              <Text style={[typography.caption, { color: colors.textMuted }]}>{t('ui.portfolio-videos')}</Text>
              <Text style={[typography.bodyStrong, { color: colors.text }]}>
                {videoCount} / {videoLimit == null ? t('ui.unlimited') : videoLimit}
              </Text>
            </View>
          </View>
          {needsUpgrade ? (
            <View style={{ gap: theme.spacing.sm }}>
              <Text style={[typography.small, { color: colors.textSecondary }]}>
                {videosUnavailable && !imagesFull
                  ? t('ui.portfolio-videos-unavailable', { plan: planName })
                  : t('ui.portfolio-plan-limit-reached')}
              </Text>
              <Button
                label={t('ui.manage-subscription')}
                variant="secondary"
                size="sm"
                onPress={() => router.push('/provider/subscription')}
                fullWidth
              />
            </View>
          ) : null}
        </Card>
      ) : null}

      <View style={{ gap: theme.spacing.sm }}>
        <SectionHeader title={t("ui.your-projects")} subtitle={`${projects.length} projects`} />
        {portfolios.isPending ? (
          <View style={{ gap: theme.spacing.sm }}>
            <Card variant="muted">
              <Skeleton height={18} />
              <Skeleton width="70%" height={12} />
            </Card>
            <Card variant="muted">
              <Skeleton height={18} />
              <Skeleton width="55%" height={12} />
            </Card>
          </View>
        ) : null}
        {portfolios.isError ? (
          <ErrorState message={t("ui.your-portfolio-could-not-be")} onRetry={() => void portfolios.refetch()} />
        ) : null}
        {portfolios.isSuccess && projects.length === 0 ? (
          <EmptyState
            icon={<ImagePlus size={24} color={colors.primaryDark} />}
            title={t("ui.no-portfolio-projects-yet")}
            message={t("ui.add-a-project-above-then")}
          />
        ) : null}
        {projects.map((project) => {
          const pairMode = pairPortfolioId === project.id;
          const uploading = upload.isPending && upload.variables?.portfolioId === project.id;
          const media = groupMedia(project.images);
          return (
            <Card key={project.id} variant="default">
              <View style={{ gap: theme.spacing.md }}>
                <View style={styles.row}>
                  <View style={{ flex: 1, gap: theme.spacing.xs }}>
                    <Text style={[typography.bodyStrong, { color: colors.text }]}>{project.title}</Text>
                    <Text style={[typography.caption, { color: colors.textMuted }]}>
                      {[project.service?.name, project.projectDate].filter(Boolean).join(' · ') || t("ui.no-service-or-date")}
                    </Text>
                  </View>
                  <View style={styles.actions}>
                    <IconButton
                      icon={<Pencil size={18} />}
                      label={`Edit ${project.title}`}
                      variant="ghost"
                      size={theme.hit.compact}
                      disabled={update.isPending}
                      onPress={() => openEdit(project)}
                    />
                    <IconButton
                      icon={<Trash2 size={18} />}
                      label={`Delete ${project.title}`}
                      variant="ghost"
                      tone="danger"
                      size={theme.hit.compact}
                      disabled={remove.isPending}
                      onPress={() => setPendingDelete({ kind: 'project', id: project.id, title: project.title })}
                    />
                  </View>
                </View>
                {project.description ? (
                  <Text style={[typography.small, { color: colors.textSecondary }]}>{project.description}</Text>
                ) : null}
                {media.groups.map((group, index) => (
                  <View key={`${group[0]?.beforeAfterGroup ?? index}`} style={styles.beforeAfter}>
                    {group.map((image, imageIndex) => (
                      <View key={image.id} style={styles.beforeAfterItem}>
                        {imageIndex > 0 ? <ArrowRight size={16} color={colors.primaryDark} /> : null}
                        {renderMedia(image)}
                      </View>
                    ))}
                  </View>
                ))}
                {media.singles.length ? (
                  <View style={styles.grid}>{media.singles.map((image) => renderMedia(image))}</View>
                ) : null}
                <Chip
                  label={t("ui.next-2-photos-are-a")}
                  tone="neutral"
                  selected={pairMode}
                  icon={pairMode ? <Check size={16} /> : <Circle size={16} />}
                  onPress={() => setPairPortfolioId(pairMode ? null : project.id)}
                />
                <View style={styles.actions}>
                  <Button
                    label={t("requests.simple.addPhotos")}
                    variant="secondary"
                    size="sm"
                    loading={uploading}
                    disabled={upload.isPending && !uploading}
                    onPress={() => void pickMedia(project.id, 'IMAGE', pairMode)}
                  />
                  <Button
                    label={t("ui.add-video")}
                    variant="secondary"
                    size="sm"
                    loading={uploading}
                    disabled={upload.isPending && !uploading}
                    onPress={() => void pickMedia(project.id, 'VIDEO', false)}
                  />
                </View>
              </View>
            </Card>
          );
        })}
      </View>

      <Card variant="muted">
        <SectionHeader title={t("ui.more-provider-tools")} />
        <MenuRow
          icon={<MapPin size={18} color={colors.primaryDark} />}
          label={t("ui.service-areas")}
          onPress={() => router.push('/provider/service-areas')}
        />
        <MenuRow
          icon={<BriefcaseBusiness size={18} color={colors.primaryDark} />}
          label={t("ui.experience")}
          onPress={() => router.push('/provider/experience')}
        />
        <MenuRow
          icon={<GraduationCap size={18} color={colors.primaryDark} />}
          label={t("ui.education")}
          onPress={() => router.push('/provider/education')}
        />
        <MenuRow
          icon={<Images size={18} color={colors.primaryDark} />}
          label={t("ui.insights")}
          onPress={() => router.push('/provider/insights')}
        />
      </Card>

      <BottomSheet
        visible={editingId !== null}
        title={t("ui.edit-project")}
        onClose={closeEdit}
        footer={<Button label={t("provider.services.saveChanges")} onPress={submitEdit} loading={update.isPending} fullWidth />}
      >
        <View style={{ gap: theme.spacing.md }}>
          <Input
            label={t("ui.project-title")}
            value={editTitle}
            onChangeText={setEditTitle}
            error={editErrors.title}
          />
          <Input
            label={t("provider.services.descriptionLabel")}
            value={editDescription}
            onChangeText={setEditDescription}
            placeholder={t("ui.what-did-the-job-involve")}
            multiline
            numberOfLines={3}
          />
          <Input
            label={t("ui.project-date")}
            value={editProjectDate}
            onChangeText={setEditProjectDate}
            placeholder="YYYY-MM-DD"
            hint={t("ui.optional-use-yyyy-mm-dd")}
            error={editErrors.projectDate}
          />
          {offeringsData.length ? (
            <View style={{ gap: theme.spacing.sm }}>
              <Text style={[typography.bodyStrong, { color: colors.text }]}>{t("catalog.service")}</Text>
              <SearchableChips
                options={offeringsData.map((offering) => ({
                  id: offering.service?.id ?? offering.serviceId,
                  label: offering.title ?? offering.service?.name ?? t("catalog.service"),
                }))}
                selectedIds={editServiceId ? [editServiceId] : []}
                onSelect={setEditServiceId}
                onClear={() => setEditServiceId('')}
                clearLabel={t("ui.no-change")}
                placeholder={t("provider.services.searchPlaceholder")}
                emptyLabel={t("provider.services.emptySearch")}
              />
            </View>
          ) : null}
          <View style={styles.row}>
            <Text style={[typography.bodyStrong, { color: colors.text, flex: 1 }]}>
              {t("ui.next-2-photos-are-a")}
            </Text>
            <Switch
              value={editPair}
              accessibilityLabel={t("ui.next-2-photos-are-a")}
              onValueChange={setEditPair}
              trackColor={{ true: colors.primary, false: colors.borderStrong }}
              thumbColor={colors.white}
            />
          </View>
          <Text style={[typography.caption, { color: colors.textMuted }]}>
            {t("ui.this-applies-to-the-next")}
          </Text>
        </View>
      </BottomSheet>

      <ConfirmDialog
        visible={Boolean(pendingDelete)}
        title={pendingDelete?.kind === 'image' ? t("ui.remove-this-media") : t("ui.delete-this-project")}
        message={
          pendingDelete?.kind === 'image'
            ? t("ui.this-media-will-be-removed-from-the-project")
            : `${pendingDelete?.title ?? t("ui.this-project")} and its media will be removed.`
        }
        confirmLabel={pendingDelete?.kind === 'image' ? t("ui.remove-media") : t("ui.delete-project")}
        destructive
        loading={pendingDelete?.kind === 'image' ? removeImage.isPending : remove.isPending}
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  formGroup: { gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  quotaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  quotaBox: { flexGrow: 1, minWidth: 130, gap: spacing.xs, borderRadius: radius.md, padding: spacing.md },
  mediaWrap: { position: 'relative', alignItems: 'flex-start', gap: spacing.xs },
  media: { width: 72, height: 72, borderRadius: radius.md },
  beforeAfter: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  beforeAfterItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
