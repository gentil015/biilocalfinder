import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, Trash2, X } from '@/src/components/icons';
import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Pressable, StyleSheet, Switch, View } from 'react-native';
import { Text } from '@/src/components/ui/Typography';
import { z } from 'zod';
import { resolvePricingMode, PricingModeCards, pricingModeLabelKey, usePricingLabel } from '@/src/components/domain/Pricing';
import { Badge } from '@/src/components/ui/Badges';
import { BottomSheet } from '@/src/components/ui/BottomSheet';
import { Button } from '@/src/components/ui/Button';
import { Card, SectionHeader } from '@/src/components/ui/Card';
import { Chip } from '@/src/components/ui/Chip';
import { ConfirmDialog } from '@/src/components/ui/ConfirmDialog';
import { HeroIconButton, HeroStat, HeroStats, ProviderHero } from '@/src/components/layout/ProviderHero';
import { FieldLabel } from '@/src/components/ui/FieldLabel';
import { FormInput } from '@/src/components/ui/FormInput';
import { Input } from '@/src/components/ui/Input';
import { Notice, type NoticeTone } from '@/src/components/ui/Notice';
import { Screen } from '@/src/components/ui/Screen';
import { SearchBar } from '@/src/components/ui/SearchBar';
import { ListSkeleton } from '@/src/components/ui/Skeleton';
import { EmptyState, ErrorState } from '@/src/components/ui/States';
import { useToast } from '@/src/components/ui/Toast';
import { categoryImageForText } from '@/src/constants/marketplace';
import { useI18n } from '@/src/i18n';
import { queryKeys, useOfferings } from '@/src/hooks/queries';
import { discoveryApi } from '@/src/services/api/endpoints/discovery';
import { providerApi } from '@/src/services/api/endpoints/provider';
import { toApiError } from '@/src/services/api/errors';
import { useTheme } from '@/src/theme/ThemeProvider';
import { radius, spacing } from '@/src/theme/metrics';
import { offeringFormSchema } from '@/src/utils/validation';
import type { OfferingItem, ServiceWithCategory } from '@/src/types/api';

type Values = z.infer<typeof offeringFormSchema>;
type NoticeState = { message: string; tone: NoticeTone } | null;
type AttributeType = 'TEXT' | 'NUMBER' | 'BOOLEAN' | 'PRICE' | 'SELECT' | 'MULTI_SELECT';
type AttributeValues = Record<string, unknown>;

interface CategoryAttribute {
  id: string;
  name: string;
  description?: string | null;
  type: AttributeType;
  isRequired?: boolean;
  options?: string[] | null;
}

const emptyValues: Values = { serviceId: '', pricingMode: 'FIXED', basePrice: '', duration: '' };

function attributeValuesFromOffering(value: unknown): AttributeValues {
  if (!value || typeof value !== 'object') return {};
  if (!Array.isArray(value)) return value as AttributeValues;
  const result: AttributeValues = {};
  for (const entry of value as Array<Record<string, unknown>>) {
    const id = entry.categoryAttributeId ?? entry.attributeId ?? (entry.categoryAttribute as { id?: string } | null)?.id;
    if (typeof id !== 'string') continue;
    if (typeof entry.booleanValue === 'boolean') result[id] = entry.booleanValue;
    else if (Array.isArray(entry.jsonValue)) result[id] = entry.jsonValue.map(String);
    else if (typeof entry.numberValue === 'number') result[id] = entry.numberValue;
    else if (typeof entry.textValue === 'string') result[id] = entry.textValue;
    else result[id] = '';
  }
  return result;
}

function toDto(values: Values, attributeValues: AttributeValues) {
  return {
    serviceId: values.serviceId,
    title: values.title || undefined,
    description: values.description || undefined,
    basePrice:
      values.pricingMode === 'DISCUSS' || values.basePrice === '' || values.basePrice === undefined
        ? undefined
        : Number(values.basePrice),
    pricingMode: values.pricingMode,
    duration: values.duration || undefined,
    attributeValues,
  };
}

export default function ProviderServicesScreen() {
  const { colors, spacing, radius, typography, borderWidth, elevation } = useTheme();
  const { t } = useI18n();
  const pricingLabel = usePricingLabel();
  const { showToast } = useToast();
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [notice, setNotice] = useState<NoticeState>(null);
  const [attributeValues, setAttributeValues] = useState<AttributeValues>({});
  const [serviceQuery, setServiceQuery] = useState('');
  const [serviceResults, setServiceResults] = useState<ServiceWithCategory[]>([]);
  const [serviceSearching, setServiceSearching] = useState(false);
  const [selectedService, setSelectedService] = useState<ServiceWithCategory | null>(null);
  const offerings = useOfferings();
  const queryClient = useQueryClient();
  const router = useRouter();
  const {
    control,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(offeringFormSchema),
    defaultValues: emptyValues,
  });
  const selectedServiceId = watch('serviceId');
  const selectedPricingMode = watch('pricingMode');
  const selectedServiceName = selectedService?.name;
  const selectedCategoryId = selectedService?.categoryId ?? selectedService?.category?.id ?? null;
  const attributesQuery = useQuery({
    queryKey: ['category-attributes', selectedCategoryId],
    queryFn: () => discoveryApi.categoryAttributes(selectedCategoryId!),
    enabled: Boolean(selectedCategoryId),
  });
  const attributes = ((attributesQuery.data ?? []) as CategoryAttribute[]).filter(
    (attribute) => typeof attribute?.id === 'string' && typeof attribute?.name === 'string' && typeof attribute?.type === 'string',
  );

  useEffect(() => {
    if (!showForm || editingId) return;
    let cancelled = false;
    const q = serviceQuery.trim();
    setServiceSearching(q.length >= 2);
    const timer = setTimeout(async () => {
      try {
        const res = await discoveryApi.searchServices({ q: q.length >= 2 ? q : undefined, limit: 20 });
        if (!cancelled) setServiceResults(res?.items ?? []);
      } catch {
        if (!cancelled) setServiceResults([]);
      } finally {
        if (!cancelled) setServiceSearching(false);
      }
    }, q.length >= 2 ? 250 : 0);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [serviceQuery, showForm, editingId]);

  const invalidate = async () => queryClient.invalidateQueries({ queryKey: queryKeys.offerings });
  const reportError = (error: unknown) => {
    const message = toApiError(error).message;
    setNotice({ message, tone: 'error' });
    showToast(message, 'error');
  };
  const create = useMutation({
    mutationFn: (values: Values) => providerApi.createOffering(toDto(values, attributeValues)),
    onSuccess: async (saved) => {
      await invalidate();
      reset(emptyValues);
      setAttributeValues({});
      setShowForm(false);
      if (saved.needsPermit) return router.push('/provider/permit');
      const message = t('provider.services.createdSuccess');
      setNotice({ message, tone: 'success' });
      showToast(message, 'success');
    },
    onError: reportError,
  });
  const update = useMutation({
    mutationFn: ({ id, values }: { id: string; values: Values }) => providerApi.updateOffering(id, toDto(values, attributeValues)),
    onSuccess: async () => {
      await invalidate();
      reset(emptyValues);
      setAttributeValues({});
      setEditingId(null);
      setShowForm(false);
      const message = t('provider.services.updatedSuccess');
      setNotice({ message, tone: 'success' });
      showToast(message, 'success');
    },
    onError: reportError,
  });
  const toggle = useMutation({
    mutationFn: ({ id, isActive }: { id: string; isActive: boolean }) => providerApi.updateOffering(id, { isActive }),
    onSuccess: async () => {
      await invalidate();
      showToast(t('provider.services.visibilitySuccess'), 'success');
    },
    onError: (error) => {
      // It may be waiting for our approval now; show that.
      void invalidate();
      reportError(error);
    },
  });
  const remove = useMutation({
    mutationFn: (id: string) => providerApi.deleteOffering(id),
    onSuccess: async () => {
      await invalidate();
      setPendingDeleteId(null);
      showToast(t('provider.services.deletedSuccess'), 'success');
    },
    onError: reportError,
  });

  const closeForm = () => {
    reset(emptyValues);
    setAttributeValues({});
    setSelectedService(null);
    setServiceQuery('');
    setServiceResults([]);
    setEditingId(null);
    setShowForm(false);
    setNotice(null);
  };
  const openCreate = () => {
    reset(emptyValues);
    setAttributeValues({});
    setSelectedService(null);
    setServiceQuery('');
    setServiceResults([]);
    setEditingId(null);
    setNotice(null);
    setShowForm(true);
  };
  const selectService = (service: ServiceWithCategory) => {
    setSelectedService(service);
    setValue('serviceId', service.id, { shouldValidate: true, shouldDirty: true });
    if (!watch('title')) setValue('title', service.name);
    setAttributeValues({});
  };
  const clearSelectedService = () => {
    setSelectedService(null);
    setValue('serviceId', '', { shouldValidate: true, shouldDirty: true });
    setAttributeValues({});
  };
  const openEdit = (offering: OfferingItem) => {
    reset({
      serviceId: offering.serviceId,
      title: offering.title ?? '',
      description: offering.description ?? '',
      basePrice: offering.basePrice !== null && offering.basePrice !== undefined ? String(offering.basePrice) : '',
      pricingMode: resolvePricingMode(offering),
      duration: offering.duration !== null && offering.duration !== undefined ? String(offering.duration) : '',
    });
    setAttributeValues(attributeValuesFromOffering(offering.attributeValues));
    setSelectedService(
      offering.service
        ? ({
            id: offering.serviceId,
            name: offering.service.name,
            categoryId: (offering.service as any).categoryId ?? offering.service.category?.id ?? '',
            slug: '',
            description: null,
            isActive: true,
            category: offering.service.category ?? undefined,
          } as ServiceWithCategory)
        : null,
    );
    setServiceQuery('');
    setServiceResults([]);
    setEditingId(offering.id);
    setNotice(null);
    setShowForm(true);
  };
  const hasAttributeValue = (attribute: CategoryAttribute) => {
    const value = attributeValues[attribute.id];
    if (attribute.type === 'BOOLEAN') return typeof value === 'boolean';
    if (Array.isArray(value)) return value.length > 0;
    if (typeof value === 'string') return value.trim().length > 0;
    return value !== undefined && value !== null;
  };
  const submit = handleSubmit((values) => {
    const missing = attributes.find((attribute) => attribute.isRequired && !hasAttributeValue(attribute));
    if (missing) {
      setNotice({ message: t('provider.services.requiredAttribute', { name: missing.name }), tone: 'error' });
      return;
    }
    if (values.pricingMode !== 'DISCUSS' && (values.basePrice === undefined || values.basePrice === '')) {
      setNotice({ message: t('pricing.priceRequired'), tone: 'error' });
      return;
    }
    if (editingId) update.mutate({ id: editingId, values });
    else create.mutate(values);
  });
  const cardStyle = {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: borderWidth.thin,
    borderRadius: radius.lg,
  };

  const setAttribute = (id: string, value: unknown) =>
    setAttributeValues((current) => ({ ...current, [id]: value }));
  const renderAttribute = (attribute: CategoryAttribute) => {
    const value = attributeValues[attribute.id];
    const requirement = attribute.isRequired ? t('common.required') : t('common.optional');
    const options = Array.isArray(attribute.options) ? attribute.options.map(String) : [];
    const caption = attribute.description ? (
      <Text style={[typography.caption, { color: colors.textMuted }]}>{attribute.description}</Text>
    ) : null;
    if (attribute.type === 'BOOLEAN') {
      return (
        <View key={attribute.id} style={{ gap: spacing.xs }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm }}>
            <View style={{ flex: 1 }}>
              <FieldLabel
                label={attribute.name}
                required={attribute.isRequired}
                optional={!attribute.isRequired}
              />
            </View>
            <Switch
              value={value === true}
              accessibilityLabel={`${attribute.name}, ${requirement}`}
              onValueChange={(next) => setAttribute(attribute.id, next)}
              trackColor={{ true: colors.primary, false: colors.borderStrong }}
              thumbColor={colors.white}
            />
          </View>
          {caption}
        </View>
      );
    }
    if (attribute.type === 'SELECT' || attribute.type === 'MULTI_SELECT') {
      const selected = attribute.type === 'SELECT' ? value : Array.isArray(value) ? value.map(String) : [];
      return (
        <View key={attribute.id} style={{ gap: spacing.sm }}>
          <FieldLabel
            label={attribute.name}
            required={attribute.isRequired}
            optional={!attribute.isRequired}
          />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {attribute.type === 'MULTI_SELECT' ? (
              <Chip
                  label={t('provider.services.notSet')}
                tone="neutral"
                selected={!Array.isArray(value) || value.length === 0}
                onPress={() => setAttribute(attribute.id, [])}
              />
            ) : (
              <Chip
                  label={t('provider.services.notSet')}
                tone="neutral"
                selected={value === undefined || value === null || value === ''}
                onPress={() => setAttribute(attribute.id, undefined)}
              />
            )}
            {options.map((option) => (
              <Chip
                key={option}
                label={option}
                tone="neutral"
                selected={
                  attribute.type === 'SELECT'
                    ? selected === option
                    : (selected as string[]).includes(option)
                }
                onPress={() => {
                  if (attribute.type === 'SELECT') setAttribute(attribute.id, option);
                  else {
                    const current = Array.isArray(value) ? value.map(String) : [];
                    setAttribute(
                      attribute.id,
                      current.includes(option) ? current.filter((item) => item !== option) : [...current, option],
                    );
                  }
                }}
              />
            ))}
          </View>
          {caption}
        </View>
      );
    }
    return (
      <View key={attribute.id} style={{ gap: spacing.xs }}>
        <Input
          label={attribute.name}
          required={attribute.isRequired}
          optional={!attribute.isRequired}
          value={value === undefined || value === null ? '' : String(value)}
          onChangeText={(text) =>
            setAttribute(
              attribute.id,
              attribute.type === 'TEXT' ? text : text === '' ? undefined : Number(text),
            )
          }
          keyboardType={attribute.type === 'TEXT' ? 'default' : 'numeric'}
          placeholder={attribute.description ?? undefined}
        />
        {caption}
      </View>
    );
  };

  return (
    <Screen padded={false} contentStyle={{ paddingBottom: spacing.xxxl }}>
      <ProviderHero
        eyebrow={t('provider.services.eyebrow')}
        title={t('provider.services.title')}
        subtitle={t('provider.services.subtitle')}
        action={
          <HeroIconButton
            icon={showForm ? <X size={20} color={colors.white} /> : <Plus size={20} color={colors.white} />}
            label={showForm ? t('provider.services.closeForm') : t('provider.services.addService')}
            onPress={() => (showForm ? closeForm() : openCreate())}
          />
        }
      >
        <HeroStats>
          <HeroStat value={offerings.data?.length ?? 0} label={t('provider.services.eyebrow')} />
          <HeroStat value={offerings.data?.filter((offering) => offering.isActive).length ?? 0} label={t('provider.services.active')} />
        </HeroStats>
      </ProviderHero>

      <View style={styles.body}>
        {notice ? <Notice message={notice.message} tone={notice.tone} /> : null}
        {errors.serviceId?.message ? <Notice message={errors.serviceId.message} tone="error" /> : null}

        <View>
          <SectionHeader
            title={t('provider.services.yourOfferings')}
            subtitle={t('provider.services.count', { count: offerings.data?.length ?? 0 })}
          />
        {offerings.isError ? (
          <ErrorState message={t('provider.services.loadError')} onRetry={() => void offerings.refetch()} />
        ) : offerings.isLoading ? (
          <ListSkeleton rows={3} />
        ) : offerings.data?.length ? (
          <View style={{ gap: spacing.md }}>
            {offerings.data.map((offering) => {
              const toggling = toggle.isPending && toggle.variables?.id === offering.id;
              const deleting = remove.isPending && remove.variables === offering.id;
              const updating = update.isPending && update.variables?.id === offering.id;
              return (
                <Card key={offering.id} variant="elevated" style={[cardStyle, elevation.subtle]}>
                  <View style={styles.offeringTop}>
                    <Image
                      source={categoryImageForText(`${offering.title ?? ''} ${offering.service?.name ?? ''} ${offering.service?.category?.name ?? ''}`)}
                      style={styles.offeringThumb}
                      contentFit="cover"
                      cachePolicy="memory-disk"
                      transition={150}
                    />
                    <View style={styles.offeringHeading}>
                      <View style={styles.offeringTitleRow}>
                        <Text style={[typography.bodyStrong, { color: colors.text, flex: 1 }]} numberOfLines={2}>
                          {offering.title ?? offering.service?.name ?? t('provider.services.serviceFallback')}
                        </Text>
                        <Badge
                          label={t(offering.needsPermit ? 'core.permitMissing' : offering.awaitingApproval ? 'core.waitingApproval' : offering.isActive ? 'provider.services.active' : 'provider.services.paused')}
                          tone={offering.awaitingApproval ? 'warning' : offering.isActive ? 'success' : 'neutral'}
                        />
                      </View>
                      <Text style={[typography.caption, { color: colors.textMuted }]} numberOfLines={1}>
                        {offering.service?.name ?? t('provider.services.offeringFallback')}
                      </Text>
                      {offering.service?.category?.name ? (
                        <Text style={[typography.caption, { color: colors.textMuted }]} numberOfLines={1}>
                          {offering.service.category.name}
                        </Text>
                      ) : null}
                    </View>
                  </View>

                  <View style={[styles.offeringPrice, { backgroundColor: colors.surfaceAlt }]}>
                    <View style={{ flex: 1, gap: 1 }}>
                      <Text style={[typography.caption, { color: colors.textMuted }]}>{t("pricing.price")}</Text>
                      <Text style={[typography.bodyStrong, { color: colors.primaryDark }]} numberOfLines={1}>
                        {pricingLabel(offering)}
                      </Text>
                    </View>
                    <View style={styles.offeringPriceMeta}>
                      <Badge label={t(pricingModeLabelKey(resolvePricingMode(offering)))} tone="neutral" />
                      {offering.duration !== null && offering.duration !== undefined && offering.duration !== '' ? (
                        <Text style={[typography.caption, { color: colors.textMuted }]}>{String(offering.duration)}</Text>
                      ) : null}
                    </View>
                  </View>

                  <View style={[styles.divider, { backgroundColor: colors.border }]} />
                  <View style={styles.offeringFooter}>
                    <View style={{ flex: 1, gap: 1 }}>
                      <Text style={[typography.caption, { color: colors.textMuted }]}>{t('provider.services.visible')}</Text>
                      <Text style={[typography.small, { color: offering.isActive ? colors.success : colors.textMuted }]}>
                        {t(offering.needsPermit ? 'core.permitMissing' : offering.awaitingApproval ? 'core.waitingApproval' : offering.isActive ? 'provider.services.active' : 'provider.services.paused')}
                      </Text>
                    </View>
                    <Switch
                      value={offering.isActive}
                      disabled={toggling || offering.awaitingApproval}
                      accessibilityLabel={t('provider.services.setVisibility', {
                        name: offering.title ?? offering.service?.name ?? t('provider.services.serviceFallback'),
                      })}
                      onValueChange={(isActive) => toggle.mutate({ id: offering.id, isActive })}
                      trackColor={{ true: colors.primary, false: colors.borderStrong }}
                      thumbColor={colors.white}
                    />
                  </View>
                  {offering.needsPermit ? (
                    <Button label={t('core.permitSend')} size="sm" onPress={() => router.push('/provider/permit')} fullWidth />
                  ) : null}
                  <View style={styles.offeringActions}>
                    <Button
                      label={t('provider.services.edit')}
                      variant="secondary"
                      size="sm"
                      icon={<Pencil size={14} color={colors.primaryDark} />}
                      loading={updating}
                      onPress={() => openEdit(offering)}
                      style={{ flex: 1 }}
                    />
                    <Button
                      label={t('provider.services.delete')}
                      variant="danger"
                      size="sm"
                      icon={<Trash2 size={14} color={colors.white} />}
                      loading={deleting}
                      onPress={() => setPendingDeleteId(offering.id)}
                      style={{ flex: 1 }}
                    />
                  </View>
                </Card>
              );
            })}
          </View>
        ) : (
          <EmptyState
            title={t('provider.services.emptyTitle')}
            message={t('provider.services.emptyBody')}
            actionLabel={t('provider.services.emptyAction')}
            onAction={openCreate}
          />
        )}
        </View>
      </View>

      <BottomSheet
        visible={showForm}
        title={t(editingId ? 'provider.services.editOffering' : 'provider.services.newOffering')}
        onClose={closeForm}
        footer={
          <Button
            label={t(editingId ? 'provider.services.saveChanges' : 'provider.services.createOffering')}
            onPress={submit}
            loading={create.isPending || update.isPending}
            fullWidth
          />
        }
      >
        <View style={{ gap: spacing.md }}>
          <View style={{ gap: spacing.sm }}>
            <FieldLabel label={t('provider.services.service')} required />
            {selectedService ? (
              <View style={{ borderWidth: borderWidth.thin, borderColor: colors.primary, backgroundColor: colors.surfaceAlt, borderRadius: radius.md, padding: spacing.md, gap: spacing.xs }}>
                <Text style={[typography.caption, { color: colors.primaryDark, fontWeight: '700', textTransform: 'uppercase' }]}>{t('provider.services.selectedServiceLabel')}</Text>
                <Text style={[typography.bodyStrong, { color: colors.text }]}>{selectedService.name}</Text>
                {selectedService.category?.name ? (
                  <Text style={[typography.caption, { color: colors.textMuted }]}>
                    {selectedService.category.parent?.name ? `${selectedService.category.parent.name} · ` : ''}{selectedService.category.name}
                  </Text>
                ) : null}
                {!editingId ? (
                  <Pressable onPress={clearSelectedService} accessibilityRole="button" style={{ alignSelf: 'flex-start', marginTop: spacing.xs }}>
                    <Text style={[typography.caption, { color: colors.primaryDark, fontWeight: '700' }]}>{t('common.change')}</Text>
                  </Pressable>
                ) : null}
              </View>
            ) : (
              <View style={{ gap: spacing.sm }}>
                <SearchBar
                  value={serviceQuery}
                  onChangeText={setServiceQuery}
                  placeholder={t('provider.services.searchPlaceholder')}
                />
                <Text style={[typography.caption, { color: colors.textMuted }]}>
                  {serviceQuery.trim().length < 2
                    ? t('provider.services.popularHint')
                    : serviceSearching
                      ? t('common.searching')
                      : t('provider.services.pickHint')}
                </Text>
                {serviceSearching && serviceResults.length === 0 ? <ListSkeleton rows={2} /> : null}
                <View style={{ gap: spacing.xs }}>
                  {serviceResults.map((service) => (
                    <Pressable
                      key={service.id}
                      onPress={() => selectService(service)}
                      accessibilityRole="button"
                      style={({ pressed }) => ({
                        borderWidth: borderWidth.thin,
                        borderColor: colors.border,
                        backgroundColor: pressed ? colors.surfaceAlt : colors.surface,
                        borderRadius: radius.md,
                        paddingHorizontal: spacing.md,
                        paddingVertical: spacing.sm,
                        gap: 2,
                      })}
                    >
                      <Text style={[typography.bodyStrong, { color: colors.text }]}>{service.name}</Text>
                      <Text style={[typography.caption, { color: colors.textMuted }]}>
                        {service.category?.parent?.name ? `${service.category.parent.name} · ` : ''}
                        {service.category?.name ?? t('provider.services.serviceFallback')}
                        {typeof (service as any).providerCount === 'number' && (service as any).providerCount > 0
                          ? ` · ${(service as any).providerCount}`
                          : ''}
                      </Text>
                    </Pressable>
                  ))}
                  {!serviceSearching && serviceResults.length === 0 ? (
                    <Text style={[typography.caption, { color: colors.textMuted }]}>{t('provider.services.emptySearch')}</Text>
                  ) : null}
                </View>
              </View>
            )}
            {errors.serviceId?.message ? <Notice message={errors.serviceId.message} tone="error" /> : null}
          </View>

          {selectedServiceId ? (
            <View style={{ gap: spacing.sm }}>
              <Text style={[typography.bodyStrong, { color: colors.text }]}>{t('provider.services.attributesTitle')}</Text>
              {attributesQuery.isError ? <Notice message={t('provider.services.attributeLoadError')} tone="error" /> : null}
              {attributesQuery.isLoading ? <ListSkeleton rows={2} /> : null}
              {attributes.length ? attributes.map(renderAttribute) : null}
              {!attributesQuery.isLoading && !attributesQuery.isError && attributes.length === 0 ? (
                <Text style={[typography.caption, { color: colors.textMuted }]}>
                  {t('provider.services.noAttributesRequired')}
                </Text>
              ) : null}
            </View>
          ) : null}

          <View style={{ gap: spacing.sm }}>
            <FieldLabel label={t('provider.offering.pricingTitle')} required />
            <PricingModeCards
              value={selectedPricingMode}
              onChange={(mode) => setValue('pricingMode', mode, { shouldValidate: true, shouldDirty: true })}
            />
          </View>

          <FormInput label={t('provider.services.titleLabel')} control={control} name="title" error={errors.title?.message} optional />
          <FormInput
            label={t('provider.services.descriptionLabel')}
            control={control}
            name="description"
            error={errors.description?.message}
            multiline
            numberOfLines={3}
            optional
          />
          {selectedPricingMode !== 'DISCUSS' ? (
            <FormInput
              label={t('pricing.price')}
              control={control}
              name="basePrice"
              error={errors.basePrice?.message}
              keyboardType="numeric"
              placeholder={t('provider.offering.priceHint')}
              required
            />
          ) : null}
          <FormInput
            label={t('provider.services.durationLabel')}
            control={control}
            name="duration"
            error={errors.duration?.message}
            placeholder={t('provider.services.durationPlaceholder')}
            optional
          />
        </View>
      </BottomSheet>

      <ConfirmDialog
        visible={pendingDeleteId !== null}
        title={t('provider.services.delete')}
        message={t('provider.services.emptyBody')}
        confirmLabel={t('provider.services.delete')}
        destructive
        loading={remove.isPending}
        onCancel={() => setPendingDeleteId(null)}
        onConfirm={() => {
          if (pendingDeleteId) remove.mutate(pendingDeleteId);
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: spacing.lg, paddingTop: spacing.xl, gap: spacing.lg },
  divider: { height: 1 },
  offeringTop: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  offeringThumb: { width: 72, height: 72, borderRadius: radius.lg },
  offeringHeading: { flex: 1, gap: 2, minWidth: 0 },
  offeringTitleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  offeringPrice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  offeringPriceMeta: { alignItems: 'flex-end', gap: spacing.xs, flexShrink: 1 },
  offeringFooter: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  offeringActions: { flexDirection: 'row', gap: spacing.sm },
});
