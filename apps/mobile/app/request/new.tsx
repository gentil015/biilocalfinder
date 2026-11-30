import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Image as ExpoImage } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { ArrowLeft, CalendarDays, Check, Clock, ImagePlus, MapPin, Wrench, X } from 'lucide-react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { Pressable, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { Text } from '@/src/components/ui/Typography';
import { z } from 'zod';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Chip } from '@/src/components/ui/Chip';
import { FieldLabel } from '@/src/components/ui/FieldLabel';
import { FormInput } from '@/src/components/ui/FormInput';
import { Input } from '@/src/components/ui/Input';
import { Notice, type NoticeTone } from '@/src/components/ui/Notice';
import { Screen } from '@/src/components/ui/Screen';
import { SearchableChips } from '@/src/components/ui/SearchableChips';
import { SearchBar } from '@/src/components/ui/SearchBar';
import { useI18n } from '@/src/i18n';
import { queryKeys, useCategories, useServices } from '@/src/hooks/queries';
import { discoveryApi } from '@/src/services/api/endpoints/discovery';
import { filesApi } from '@/src/services/api/endpoints/files';
import { requestsApi } from '@/src/services/api/endpoints/requests';
import { toApiError } from '@/src/services/api/errors';
import { useAppStore } from '@/src/stores/app.store';
import { useTheme } from '@/src/theme/ThemeProvider';
import { hit, radius, spacing, typography } from '@/src/theme/metrics';
import { serviceRequestFormSchema } from '@/src/utils/validation';

type FormValues = z.infer<typeof serviceRequestFormSchema>;

type AttributeDef = {
  id: string;
  name: string;
  slug: string;
  type: string;
  isRequired?: boolean;
  options?: string[] | null;
  description?: string | null;
};

function pad(n: number) { return String(n).padStart(2, '0'); }
function todayStr() { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
function addDays(base: Date, days: number) { const d = new Date(base); d.setDate(d.getDate() + days); return d; }
function toDateStr(d: Date) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
function paramValue(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}
function budgetParam(value: string | string[] | undefined): number | '' | undefined {
  const raw = paramValue(value);
  if (!raw) return '';
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : '';
}
function asAttributeDefs(value: unknown): AttributeDef[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((item) => {
    if (!item || typeof item !== 'object') return [];
    const raw = item as Record<string, unknown>;
    if (typeof raw.id !== 'string' || typeof raw.name !== 'string') return [];
    return [{
      id: raw.id,
      name: raw.name,
      slug: typeof raw.slug === 'string' ? raw.slug : raw.id,
      type: typeof raw.type === 'string' ? raw.type : 'TEXT',
      isRequired: raw.isRequired === true,
      options: Array.isArray(raw.options) ? raw.options.filter((option): option is string => typeof option === 'string') : null,
      description: typeof raw.description === 'string' ? raw.description : null,
    }];
  });
}
function parseAttributeValues(value: string | undefined): Record<string, unknown> {
  if (!value) return {};
  try {
    const parsed: unknown = JSON.parse(value);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed as Record<string, unknown>;
  } catch {
    return {};
  }
}
function asStringValue(value: unknown): string {
  if (value === undefined || value === null) return '';
  return String(value);
}

function AttributeInput({
  attribute,
  value,
  onChange,
}: {
  attribute: AttributeDef;
  value: unknown;
  onChange: (value: unknown) => void;
}) {
  const { colors } = useTheme();
  if (attribute.type === 'BOOLEAN') {
    return (
      <View style={styles.row}>
        <Text style={[typography.small, { color: colors.textSecondary, flex: 1 }]}>{attribute.name}</Text>
        <Switch value={value === true} onValueChange={onChange} accessibilityLabel={attribute.name} />
      </View>
    );
  }
  if (attribute.type === 'SELECT' || attribute.type === 'MULTI_SELECT') {
    const selected = Array.isArray(value) ? value.map(String) : typeof value === 'string' ? [value] : [];
    return (
      <View style={{ gap: spacing.sm }}>
        <Text style={[typography.small, { color: colors.textSecondary }]}>{attribute.name}</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {(attribute.options ?? []).map((option) => {
            const active = selected.includes(option);
            return (
              <Chip
                key={option}
                label={option}
                selected={active}
                onPress={() => {
                  if (attribute.type === 'SELECT') onChange(active ? undefined : option);
                  else onChange(active ? selected.filter((item) => item !== option) : [...selected, option]);
                }}
              />
            );
          })}
        </ScrollView>
      </View>
    );
  }
  const numeric = attribute.type === 'NUMBER' || attribute.type === 'PRICE';
  return (
    <Input
      label={attribute.name}
      value={asStringValue(value)}
      onChangeText={(text) => onChange(numeric ? (text === '' ? '' : Number(text)) : text)}
      keyboardType={numeric ? 'numeric' : 'default'}
      hint={attribute.description ?? undefined}
    />
  );
}

function FormSection({
  label,
  icon,
  title,
  subtitle,
  children,
}: {
  label: string;
  icon: ReactNode;
  title: string;
  subtitle?: string;
  children: ReactNode;
}) {
  const { colors } = useTheme();
  return (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <View style={[styles.stepIcon, { backgroundColor: colors.primarySoft }]}>{icon}</View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={[typography.eyebrow, { color: colors.primary }]}>{label}</Text>
          <Text style={[typography.h3, { color: colors.text }]}>{title}</Text>
          {subtitle ? <Text style={[typography.caption, { color: colors.textMuted }]}>{subtitle}</Text> : null}
        </View>
      </View>
      <Card style={styles.sectionCard}>{children}</Card>
    </View>
  );
}

export default function NewServiceRequestScreen() {
  const params = useLocalSearchParams<{
    providerId?: string;
    serviceId?: string;
    serviceOfferingId?: string;
    title?: string;
    description?: string;
    preferredDate?: string;
    preferredTime?: string;
    budgetMin?: string;
    budgetMax?: string;
    additionalNotes?: string;
    notes?: string;
    isPublic?: string;
    locationId?: string;
    locationLabel?: string;
    attributeValues?: string;
  }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors } = useTheme();
  const { t, date } = useI18n();
  const categories = useCategories();
  const storedLocation = useAppStore((state) => state.selectedLocation);
  const locationId = (storedLocation as unknown as { id?: string } | null)?.id ?? paramValue(params.locationId);
  const locationLabel = storedLocation?.label ?? paramValue(params.locationLabel);
  const [categoryId, setCategoryId] = useState<string | undefined>();
  const [serviceQuery, setServiceQuery] = useState('');
  const services = useServices(categoryId);
  const allServices = useServices(undefined);
  const [images, setImages] = useState<Array<{ key: string; url: string; uploading?: boolean; error?: string }>>([]);
  const [notice, setNotice] = useState<{ message: string; tone: NoticeTone } | null>(null);
  const [isPublic] = useState(paramValue(params.isPublic) === 'true' || !paramValue(params.providerId));
  const [showDateInput, setShowDateInput] = useState(false);
  const [showTimeInput, setShowTimeInput] = useState(false);
  const [attributeValues, setAttributeValues] = useState<Record<string, unknown>>(() => parseAttributeValues(paramValue(params.attributeValues)));
  const {
    control,
    setValue,
    watch,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(serviceRequestFormSchema),
    defaultValues: {
      serviceId: paramValue(params.serviceId) ?? '',
      serviceOfferingId: paramValue(params.serviceOfferingId),
      providerId: paramValue(params.providerId),
      title: paramValue(params.title) ?? '',
      description: paramValue(params.description) ?? '',
      preferredDate: paramValue(params.preferredDate) || todayStr(),
      preferredTime: paramValue(params.preferredTime) ?? '',
      budgetMin: budgetParam(params.budgetMin),
      budgetMax: budgetParam(params.budgetMax),
      additionalNotes: paramValue(params.additionalNotes) ?? paramValue(params.notes) ?? '',
      locationNote: locationLabel ?? '',
      images: [],
    },
  });

  const selectedServiceId = watch('serviceId');
  const selectedServiceOfferingId = watch('serviceOfferingId');
  const preferredDate = watch('preferredDate');
  const preferredTime = watch('preferredTime');
  const locationNote = watch('locationNote');
  const dateOptions = useMemo(() => Array.from({ length: 14 }, (_, i) => toDateStr(addDays(new Date(), i))), []);
  const timeOptions = ['08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00', '17:00'];
  const serviceOptions = (categoryId ? services.data : allServices.data) ?? [];
  const filteredServiceOptions = useMemo(() => {
    const needle = serviceQuery.trim().toLowerCase();
    if (!needle) return serviceOptions;
    return serviceOptions.filter((service) => service.name.toLowerCase().includes(needle));
  }, [serviceOptions, serviceQuery]);
  const selectedServiceName = (allServices.data ?? services.data ?? []).find((s) => s.id === selectedServiceId)?.name;
  const attributeCategoryId = (allServices.data ?? services.data ?? []).find((s) => s.id === selectedServiceId)?.categoryId ?? categoryId;
  const categoryAttributes = useQuery({
    queryKey: ['category-attributes', attributeCategoryId ?? null],
    queryFn: () => discoveryApi.categoryAttributes(attributeCategoryId!),
    enabled: Boolean(attributeCategoryId),
  });
  const attributes = asAttributeDefs(categoryAttributes.data);

  const mutation = useMutation({
    mutationFn: (values: FormValues) =>
      requestsApi.create({
        serviceId: values.serviceId || undefined,
        providerId: values.providerId || undefined,
        serviceOfferingId: values.serviceOfferingId || undefined,
        isPublic,
        locationId: locationId || undefined,
        locationNote: values.locationNote?.trim() || undefined,
        attributeValues: Object.keys(attributeValues).length ? attributeValues : undefined,
        title: values.title?.trim() || undefined,
        description: values.description?.trim() || undefined,
        preferredDate: values.preferredDate,
        preferredTime: values.preferredTime || undefined,
        budgetMin: values.budgetMin === '' || values.budgetMin === undefined ? undefined : Number(values.budgetMin),
        budgetMax: values.budgetMax === '' || values.budgetMax === undefined ? undefined : Number(values.budgetMax),
        additionalNotes: values.additionalNotes || undefined,
        images: images.filter((i) => !i.uploading && !i.error).map((image) => image.key).length
          ? images.filter((i) => !i.uploading && !i.error).map((image) => image.key)
          : undefined,
      }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.myRequests }),
        queryClient.invalidateQueries({ queryKey: ['bookings'] }),
      ]);
      router.push('/requests');
    },
    onError: (error) => setNotice({ message: toApiError(error).message, tone: 'error' }),
  });

  const pickImages = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, selectionLimit: 5, quality: 0.7 });
    if (result.canceled) return;
    const remaining = 5 - images.length;
    const assets = result.assets.slice(0, remaining);
    for (const asset of assets) {
      const tempId = `${Date.now()}-${Math.random()}`;
      setImages((current) => [...current, { key: tempId, url: asset.uri, uploading: true }]);
      try {
        const uploaded = await filesApi.uploadImage(asset);
        setImages((current) => current.map((img) => img.key === tempId ? { key: uploaded.key, url: uploaded.url } : img));
      } catch (error) {
        setImages((current) => current.map((img) => img.key === tempId ? { ...img, uploading: false, error: toApiError(error).message } : img));
      }
    }
  };

  const selectService = (id: string) => {
    setValue('serviceId', id, { shouldValidate: true });
    setAttributeValues({});
  };

  const formatDateLabel = (value: string) => date(`${value}T00:00:00`, { weekday: 'short', day: 'numeric', month: 'short' });
  const readyImages = images.filter((image) => !image.uploading && !image.error);
  const summary = [
    selectedServiceName ?? (isPublic ? t('requests.simple.openRequest') : t('requests.simple.directRequest')),
    preferredDate ? formatDateLabel(preferredDate) : null,
    readyImages.length
      ? readyImages.length === 1
        ? t('requests.simple.photoCountOne')
        : t('requests.simple.photoCount', { count: readyImages.length })
      : null,
  ]
    .filter(Boolean)
    .join('  ·  ');

  return (
    <Screen padded={false} edges={['top', 'bottom']}>
      <View style={[styles.hero, { backgroundColor: colors.primary }]}>
        <View style={styles.heroBar}>
          <Pressable accessibilityRole="button" accessibilityLabel={t('requests.simple.goBack')} onPress={() => router.back()} style={[styles.backButton, { backgroundColor: colors.goldSoft }]}>
            <ArrowLeft size={18} color={colors.primaryDark} />
          </Pressable>
          <View style={[styles.heroPill, { borderColor: colors.goldSoft }]}>
            <Text style={[typography.caption, { color: colors.textOnPrimary }]}>{t('requests.simple.guidedForm')}</Text>
          </View>
        </View>
        <View style={styles.heroTop}>
          <View style={[styles.heroIcon, { backgroundColor: colors.goldSoft }]}>
            <Wrench size={22} color={colors.primaryDark} />
          </View>
          <View style={styles.heroText}>
            <Text style={[typography.eyebrow, { color: colors.gold }]}>{t('requests.simple.newRequest')}</Text>
            <Text style={[typography.h1, { color: colors.textOnPrimary }]}>{t('requests.simple.title')}</Text>
            <Text style={[typography.body, { color: colors.textOnPrimary, opacity: 0.86 }]}>
              {t('requests.simple.subtitle')}
            </Text>
          </View>
        </View>
        <View style={styles.heroMeta}>
          <View style={styles.heroMetaItem}>
            <MapPin size={14} color={colors.gold} />
            <Text style={[typography.caption, { color: colors.textOnPrimary }]} numberOfLines={1}>
              {locationNote || t('requests.simple.locationNotSet')}
            </Text>
          </View>
          <View style={styles.heroMetaItem}>
            <CalendarDays size={14} color={colors.gold} />
            <Text style={[typography.caption, { color: colors.textOnPrimary }]}>
              {preferredDate ? formatDateLabel(preferredDate) : ''}
            </Text>
          </View>
        </View>
      </View>

      <View style={styles.content}>
        <Notice message={notice?.message ?? null} tone={notice?.tone} />

        {selectedServiceOfferingId ? (
          <Card style={styles.highlightCard}>
            <View style={styles.row}>
              <View style={[styles.smallIcon, { backgroundColor: colors.primarySoft }]}>
                <Check size={16} color={colors.primaryDark} />
              </View>
              <Text style={[typography.eyebrow, { color: colors.primary, flex: 1 }]}>{t('requests.simple.preselected')}</Text>
            </View>
            <Text style={[typography.h3, { color: colors.text }]}>{selectedServiceName ?? t('requests.simple.selectedService')}</Text>
            <Text style={[typography.caption, { color: colors.textMuted }]}>{t('requests.simple.preselectedHint')}</Text>
          </Card>
        ) : null}

        <FormSection label={t('requests.simple.what')} icon={<Wrench size={18} color={colors.primaryDark} />} title={t('requests.simple.whatTitle')} subtitle={t('requests.simple.whatHint')}>
          {selectedServiceOfferingId ? (
            <Text style={[typography.bodyStrong, { color: colors.text }]}>{selectedServiceName ?? t('requests.simple.selectedService')}</Text>
          ) : (
            <>
              <FieldLabel label={t('requests.simple.service')} required />
              <SearchableChips
                options={(categories.data ?? []).map((category) => ({ id: category.id, label: category.name }))}
                selectedIds={categoryId ? [categoryId] : []}
                onSelect={(id) => { setCategoryId(categoryId === id ? undefined : id); setServiceQuery(''); }}
                onClear={() => { setCategoryId(undefined); setServiceQuery(''); }}
                clearLabel={t('requests.simple.all')}
                placeholder={t('requests.simple.searchCategories')}
                emptyLabel={t('requests.simple.noCategories')}
              />
              <SearchBar value={serviceQuery} onChangeText={setServiceQuery} placeholder={t('requests.simple.servicePlaceholder')} onClear={() => setServiceQuery('')} />
              <View style={styles.optionGrid}>
                {filteredServiceOptions.map((service) => {
                  const selected = selectedServiceId === service.id;
                  return (
                    <Pressable
                      key={service.id}
                      accessibilityRole="button"
                      accessibilityLabel={service.name}
                      accessibilityState={{ selected }}
                      onPress={() => selectService(service.id)}
                      style={({ pressed }) => [
                        styles.option,
                        {
                          backgroundColor: selected ? colors.primarySoft : colors.surfaceAlt,
                          borderColor: selected ? colors.primary : colors.border,
                        },
                        pressed && styles.pressed,
                      ]}
                    >
                      <Text style={[typography.small, { color: selected ? colors.primaryDark : colors.text, flex: 1 }]} numberOfLines={2}>
                        {service.name}
                      </Text>
                      {selected ? <Check size={14} color={colors.primaryDark} /> : null}
                    </Pressable>
                  );
                })}
              </View>
              {!filteredServiceOptions.length ? (
                <Text style={[typography.caption, { color: colors.textMuted }]}>{t('requests.simple.serviceEmpty')}</Text>
              ) : null}
            </>
          )}
          {errors.serviceId ? <Text style={[typography.caption, { color: colors.danger }]}>{t('requests.simple.errorWhat')}</Text> : null}
          {!selectedServiceOfferingId ? (
            <FormInput label={t('requests.simple.titleLabel')} control={control} name="title" error={errors.title?.message} placeholder={t('requests.simple.titlePlaceholder')} required />
          ) : null}
          <FormInput
            label={t('requests.simple.descriptionLabel')}
            control={control}
            name="description"
            error={errors.description?.message}
            placeholder={t('requests.simple.descriptionPlaceholder')}
            multiline
            numberOfLines={4}
            required
          />
          {attributes.length ? (
            <View style={{ gap: spacing.sm }}>
              <FieldLabel label={t('requests.simple.serviceDetails')} optional />
              <Text style={[typography.caption, { color: colors.textMuted }]}>{t('requests.simple.serviceDetailsHint')}</Text>
              {attributes.map((attribute) => (
                <AttributeInput
                  key={attribute.id}
                  attribute={attribute}
                  value={attributeValues[attribute.id]}
                  onChange={(value) => setAttributeValues((current) => {
                    const next = { ...current };
                    if (value === undefined || value === '') delete next[attribute.id];
                    else next[attribute.id] = value;
                    return next;
                  })}
                />
              ))}
            </View>
          ) : null}
        </FormSection>

        <FormSection label={t('requests.simple.where')} icon={<MapPin size={18} color={colors.primaryDark} />} title={t('requests.simple.whereTitle')} subtitle={t('requests.simple.whereHint')}>
          <FormInput
            label={t('requests.simple.where')}
            control={control}
            name="locationNote"
            error={errors.locationNote?.message}
            placeholder={t('requests.simple.wherePlaceholder')}
            optional
          />
          {!locationNote ? <Text style={[typography.caption, { color: colors.textMuted }]}>{t('requests.simple.locationNotSet')}</Text> : null}
        </FormSection>

        <FormSection label={t('requests.simple.when')} icon={<CalendarDays size={18} color={colors.primaryDark} />} title={t('requests.simple.whenTitle')} subtitle={t('requests.simple.whenHint')}>
          <View style={styles.fieldGroup}>
            <View style={styles.labelRow}>
              <CalendarDays size={16} color={colors.primary} />
              <FieldLabel label={t('requests.simple.dateLabel')} required />
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
              {dateOptions.map((d) => (
                <Chip key={d} label={formatDateLabel(d)} selected={preferredDate === d && !showDateInput} onPress={() => { setShowDateInput(false); setValue('preferredDate', d, { shouldValidate: true }); }} />
              ))}
              <Chip label={t('requests.simple.dateOther')} selected={showDateInput} onPress={() => setShowDateInput((current) => !current)} />
            </ScrollView>
            {showDateInput || errors.preferredDate ? (
              <FormInput label={t('requests.simple.dateFormat')} control={control} name="preferredDate" error={errors.preferredDate?.message} placeholder="2026-12-15" required />
            ) : null}
          </View>
          <View style={styles.fieldGroup}>
            <View style={styles.labelRow}>
              <Clock size={16} color={colors.primary} />
              <FieldLabel label={t('requests.simple.timeLabel')} optional />
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
              <Chip label={t('requests.simple.timeAny')} selected={!preferredTime && !showTimeInput} onPress={() => { setShowTimeInput(false); setValue('preferredTime', '', { shouldValidate: true }); }} />
              {timeOptions.map((time) => (
                <Chip key={time} label={time} selected={preferredTime === time && !showTimeInput} onPress={() => { setShowTimeInput(false); setValue('preferredTime', time, { shouldValidate: true }); }} />
              ))}
              <Chip label={t('requests.simple.dateOther')} selected={showTimeInput} onPress={() => setShowTimeInput((current) => !current)} />
            </ScrollView>
            {showTimeInput || errors.preferredTime ? (
              <FormInput label={t('requests.simple.timeFormat')} control={control} name="preferredTime" error={errors.preferredTime?.message} placeholder="09:00" optional />
            ) : null}
          </View>
        </FormSection>

        <FormSection label={t('requests.simple.details')} icon={<ImagePlus size={18} color={colors.primaryDark} />} title={t('requests.simple.detailsTitle')} subtitle={t('requests.simple.detailsHint')}>
          <FormInput
            label={t('requests.simple.notesLabel')}
            control={control}
            name="additionalNotes"
            error={errors.additionalNotes?.message}
            multiline
            numberOfLines={3}
            placeholder={t('requests.simple.notesPlaceholder')}
            optional
          />
          <View style={styles.fieldGroup}>
            <FieldLabel label={t('requests.simple.photos')} optional />
            <Pressable accessibilityRole="button" accessibilityLabel={t('requests.simple.addPhotos')} onPress={() => void pickImages()} style={[styles.upload, { borderColor: colors.borderStrong, backgroundColor: colors.surfaceAlt }]}>
              <ImagePlus size={18} color={colors.primaryDark} />
              <View style={{ gap: 2 }}>
                <Text style={[typography.small, { color: colors.primaryDark, fontWeight: '600' }]}>{t('requests.simple.addPhotos')}</Text>
                <Text style={[typography.caption, { color: colors.textMuted }]}>{t('requests.simple.photosHint')}</Text>
              </View>
            </Pressable>
            {images.length ? (
              <View style={styles.imageRow}>
                {images.map((image, index) => (
                  <View key={`${image.key}-${index}`} style={styles.imageWrap}>
                    <ExpoImage source={{ uri: image.url }} style={styles.image} contentFit="cover" />
                    {image.uploading ? (
                      <View style={[styles.imageOverlay, { backgroundColor: colors.overlay }]}>
                        <Text style={[typography.caption, { color: colors.white }]}>{t('requests.simple.uploading')}</Text>
                      </View>
                    ) : null}
                    {image.error ? (
                      <View style={[styles.imageOverlay, { backgroundColor: colors.danger }]}>
                        <Text style={[typography.caption, { color: colors.white }]}>{t('requests.simple.failed')}</Text>
                      </View>
                    ) : null}
                    <Pressable accessibilityRole="button" accessibilityLabel={t('requests.simple.removePhoto')} onPress={() => setImages((current) => current.filter((_, i) => i !== index))} style={[styles.remove, { backgroundColor: colors.danger }]}>
                      <X size={12} color={colors.white} />
                    </Pressable>
                  </View>
                ))}
              </View>
            ) : null}
          </View>
        </FormSection>

        <Card style={[styles.submitCard, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={styles.footerRow}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[typography.eyebrow, { color: colors.primary }]}>{t('requests.simple.ready')}</Text>
              <Text style={[typography.caption, { color: colors.textMuted }]} numberOfLines={2}>{summary}</Text>
              <Text style={[typography.caption, { color: colors.textMuted }]} numberOfLines={3}>{t('requests.simple.footer')}</Text>
            </View>
            <Button label={t('requests.simple.send')} onPress={handleSubmit((values) => mutation.mutate(values))} loading={isSubmitting || mutation.isPending} disabled={images.some((i) => i.uploading)} />
          </View>
        </Card>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xl,
    paddingBottom: spacing.lg,
    borderBottomLeftRadius: radius.xl,
    borderBottomRightRadius: radius.xl,
  },
  heroBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.lg },
  backButton: { width: hit.min, height: hit.min, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  heroPill: { borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: spacing.xs },
  heroTop: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  heroIcon: { width: 44, height: 44, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  heroText: { flex: 1, gap: spacing.xs },
  heroMeta: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.lg },
  heroMetaItem: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, maxWidth: '48%' },
  content: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg, paddingBottom: spacing.xxl, gap: spacing.lg },
  section: { gap: spacing.sm },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  stepIcon: { width: 40, height: 40, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  sectionCard: { gap: spacing.md },
  highlightCard: { gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  smallIcon: { width: 30, height: 30, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  chips: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingRight: spacing.md },
  optionGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  option: {
    flexGrow: 1,
    flexBasis: '46%',
    minHeight: 54,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderWidth: 1,
    borderRadius: radius.md,
  },
  pressed: { opacity: 0.7 },
  fieldGroup: { gap: spacing.sm },
  labelRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  upload: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: 64, borderWidth: 1, borderStyle: 'dashed', borderRadius: radius.md, padding: spacing.md },
  imageRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  imageWrap: { position: 'relative' },
  image: { width: 72, height: 72, borderRadius: radius.sm },
  imageOverlay: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm },
  remove: { position: 'absolute', top: -6, right: -6, width: 22, height: 22, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  submitCard: { padding: spacing.md, gap: spacing.md },
  footerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
});
