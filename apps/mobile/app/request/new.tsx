import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { ArrowLeft, Check, ImagePlus, Send, X } from '@/src/components/icons';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Chip } from '@/src/components/ui/Chip';
import { IconButton } from '@/src/components/ui/IconButton';
import { Input } from '@/src/components/ui/Input';
import { Notice } from '@/src/components/ui/Notice';
import { Screen } from '@/src/components/ui/Screen';
import { SearchBar } from '@/src/components/ui/SearchBar';
import { Text } from '@/src/components/ui/Typography';
import { readDraft } from '@/src/features/find/connect';
import { queryKeys, useProvider, useServices } from '@/src/hooks/queries';
import { useI18n, type TranslationKey } from '@/src/i18n';
import { filesApi } from '@/src/services/api/endpoints/files';
import { requestsApi } from '@/src/services/api/endpoints/requests';
import { toApiError } from '@/src/services/api/errors';
import { useAppStore } from '@/src/stores/app.store';
import { useTheme } from '@/src/theme/ThemeProvider';
import { borderWidth, hit, radius, spacing, typography } from '@/src/theme/metrics';

const MAX_PHOTOS = 5;
const SERVICES_SHOWN = 6;
const DAYS_AHEAD = 14;
const TIMES = Array.from({ length: 32 }, (_, half) => `${String(6 + Math.floor(half / 2)).padStart(2, '0')}:${half % 2 ? '30' : '00'}`);

type Params = Partial<
  Record<
    | 'providerId'
    | 'serviceId'
    | 'serviceOfferingId'
    | 'title'
    | 'description'
    | 'preferredDate'
    | 'preferredTime'
    | 'budgetMin'
    | 'budgetMax'
    | 'additionalNotes'
    | 'notes'
    | 'isPublic'
    | 'locationId'
    | 'locationLabel'
    | 'attributeValues'
    | 'prepared'
    | 'draft',
    string
  >
>;

type Field = 'service' | 'description' | 'place' | 'day' | 'budget';

interface Photo {
  key: string;
  uri: string;
  uploading?: boolean;
}

function isoDay(daysFromToday: number): string {
  const day = new Date();
  day.setDate(day.getDate() + daysFromToday);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`;
}

/** Answers the assistant prepared for the category; anything malformed is ignored. */
function parseAnswers(value?: string): Record<string, unknown> | undefined {
  if (!value) return undefined;
  try {
    const parsed: unknown = JSON.parse(value);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return undefined;
    return Object.keys(parsed).length ? (parsed as Record<string, unknown>) : undefined;
  } catch {
    return undefined;
  }
}

const amount = (value?: string) => (value && Number.isFinite(Number(value)) ? Number(value) : undefined);
const digits = (value?: string) => (amount(value) === undefined ? '' : String(Math.round(amount(value)!)));

/** One screen, four questions: which service, what is wrong, where and when. */
export default function NewRequestScreen() {
  const link = useLocalSearchParams<Params>();
  const params: Params = link.draft === '1' ? { ...readDraft(), ...link } : link;
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors } = useTheme();
  const { t, date } = useI18n();
  const saved = useAppStore((state) => state.selectedLocation);
  const services = useServices();
  const provider = useProvider(params.providerId);

  const [serviceId, setServiceId] = useState(params.serviceId ?? '');
  const [serviceQuery, setServiceQuery] = useState('');
  const [description, setDescription] = useState(params.description ?? '');
  // Filled in from "Find for me": the place the client named there wins over the
  // saved one, and every value that will be sent is shown.
  const prepared = params.prepared === '1';
  const [place, setPlace] = useState((prepared && params.locationLabel) || saved?.label || params.locationLabel || '');
  const [day, setDay] = useState(params.preferredDate ?? '');
  const [time, setTime] = useState(params.preferredTime ?? '');
  const [budgetMin, setBudgetMin] = useState(digits(params.budgetMin));
  const [budgetMax, setBudgetMax] = useState(digits(params.budgetMax));
  // Only asked when it came with the request, so the plain form stays short.
  const showBudget = Boolean(digits(params.budgetMin) || digits(params.budgetMax));
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [errors, setErrors] = useState<Partial<Record<Field, TranslationKey>>>({});
  const [photoError, setPhotoError] = useState<string | null>(null);

  const offeringId = params.serviceOfferingId;
  const offering = provider.data?.serviceOfferings?.find((item) => item.id === offeringId);
  const serviceName = offering?.title ?? services.data?.find((service) => service.id === serviceId)?.name;

  // "Closest matches" offer something related, not the exact service that was
  // searched for. Never send a provider a request for a service they don't do.
  useEffect(() => {
    if (!params.providerId || offeringId) return;
    const own = [...new Set((provider.data?.serviceOfferings ?? []).map((item) => item.serviceId).filter(Boolean))] as string[];
    if (!own.length) return;
    setServiceId((current) => (current && !own.includes(current) ? (own.length === 1 ? own[0] : '') : current));
  }, [params.providerId, offeringId, provider.data]);

  // When asking one provider, offer only what they actually do.
  const options = useMemo(() => {
    const own = provider.data?.serviceOfferings;
    const available = (services.data ?? []).filter(
      (service) => !params.providerId || !own?.length || own.some((item) => item.serviceId === service.id),
    );
    const needle = serviceQuery.trim().toLowerCase();
    return needle ? available.filter((service) => service.name.toLowerCase().includes(needle)) : available;
  }, [params.providerId, provider.data, serviceQuery, services.data]);

  // A day that came with the request goes first, where it can be seen.
  const givenDay = params.preferredDate && params.preferredDate > isoDay(1) ? params.preferredDate : null;
  const days = useMemo(() => {
    const list = Array.from({ length: DAYS_AHEAD }, (_, index) => isoDay(index));
    return givenDay ? [givenDay, ...list.filter((value) => value !== givenDay)] : list;
  }, [givenDay]);
  const times = params.preferredTime ? [params.preferredTime, ...TIMES.filter((value) => value !== params.preferredTime)] : [];
  const dayLabel = (value: string) =>
    value === isoDay(0)
      ? t('core.today')
      : value === isoDay(1)
        ? t('core.tomorrow')
        : date(`${value}T00:00:00`, { weekday: 'short', day: 'numeric', month: 'short' });

  const clear = (field: Field) => setErrors((current) => ({ ...current, [field]: undefined }));

  const send = useMutation({
    mutationFn: () =>
      requestsApi.create({
        serviceId: serviceId || undefined,
        serviceOfferingId: offeringId,
        providerId: params.providerId,
        isPublic: params.isPublic === 'true' || !params.providerId,
        title: (params.title?.trim() || serviceName)?.slice(0, 120),
        description: description.trim(),
        locationNote: place.trim(),
        locationId: params.locationId,
        preferredDate: day,
        preferredTime: time || undefined,
        budgetMin: amount(budgetMin),
        budgetMax: amount(budgetMax),
        additionalNotes: params.additionalNotes || params.notes || undefined,
        attributeValues: parseAnswers(params.attributeValues),
        images: photos.length ? photos.map((photo) => photo.key) : undefined,
      }),
    onSuccess: async (request) => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.myRequests });
      router.replace({ pathname: '/request/[id]', params: { id: request.id } });
    },
  });

  const submit = () => {
    const found: Partial<Record<Field, TranslationKey>> = {};
    if (!serviceId && !offeringId) found.service = 'core.errorService';
    if (!description.trim()) found.description = 'core.errorWhat';
    if (!place.trim()) found.place = 'core.errorWhere';
    if (!day || day < isoDay(0)) found.day = 'core.errorWhen';
    if (budgetMin && budgetMax && Number(budgetMin) > Number(budgetMax)) found.budget = 'core.errorBudget';
    setErrors(found);
    if (Object.keys(found).length === 0) send.mutate();
  };

  const addPhotos = async () => {
    setPhotoError(null);
    const picked = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: MAX_PHOTOS - photos.length,
      quality: 0.7,
      preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
    });
    if (picked.canceled) return;
    for (const asset of picked.assets.slice(0, MAX_PHOTOS - photos.length)) {
      setPhotos((current) => [...current, { key: asset.uri, uri: asset.uri, uploading: true }]);
      try {
        const uploaded = await filesApi.uploadImage(asset);
        setPhotos((current) => current.map((p) => (p.key === asset.uri ? { key: uploaded.key, uri: asset.uri } : p)));
      } catch (error) {
        setPhotos((current) => current.filter((p) => p.key !== asset.uri));
        setPhotoError(toApiError(error).message);
      }
    }
  };

  const problem = (field: Field) =>
    errors[field] ? (
      <Text accessibilityRole="alert" style={[typography.small, { color: colors.danger }]}>{t(errors[field])}</Text>
    ) : null;
  const label = (text: string) => <Text style={[typography.bodyStrong, { color: colors.text }]}>{text}</Text>;

  return (
    <Screen edges={['top', 'bottom']} contentStyle={styles.screen}>
      <IconButton icon={<ArrowLeft size={20} color={colors.text} />} label={t('requests.simple.goBack')} variant="ghost" onPress={() => router.back()} />
      <View style={styles.field}>
        <Text accessibilityRole="header" style={[typography.h1, { color: colors.text }]}>
          {provider.data?.businessName ?? t('core.need')}
        </Text>
        <Text style={[typography.body, { color: colors.textSecondary }]}>
          {t(params.providerId ? 'core.needDirect' : 'core.needBody')}
        </Text>
      </View>

      {prepared ? <Notice message={t('core.prepared')} /> : null}

      <Card style={styles.form}>
        <View style={styles.field}>
          {label(t('core.service'))}
          {offeringId || (serviceId && !serviceQuery && serviceName) ? (
            <View style={[styles.chosen, { backgroundColor: colors.primarySoft }]}>
              <Check size={18} color={colors.primaryDark} />
              <Text style={[typography.body, styles.fill, { color: colors.primaryDark }]}>{serviceName ?? t('requests.simple.selectedService')}</Text>
              {!offeringId ? (
                <IconButton
                  icon={<X size={18} color={colors.primaryDark} />}
                  label={t('core.chooseService')}
                  variant="ghost"
                  onPress={() => setServiceId('')}
                />
              ) : null}
            </View>
          ) : (
            <>
              <SearchBar filled value={serviceQuery} onChangeText={setServiceQuery} placeholder={t('core.chooseService')} />
              {options.slice(0, SERVICES_SHOWN).map((service) => (
                <Pressable
                  key={service.id}
                  accessibilityRole="button"
                  accessibilityLabel={service.name}
                  onPress={() => {
                    setServiceId(service.id);
                    setServiceQuery('');
                    clear('service');
                  }}
                  style={[styles.option, { borderColor: colors.border }]}
                >
                  <Text style={[typography.body, { color: colors.text }]}>{service.name}</Text>
                </Pressable>
              ))}
              {services.data && options.length === 0 ? (
                <Text style={[typography.small, { color: colors.textMuted }]}>{t('requests.simple.serviceEmpty')}</Text>
              ) : null}
              {services.isError ? <Notice message={t('core.loadError')} tone="error" /> : null}
            </>
          )}
          {problem('service')}
        </View>

        <View style={styles.field}>
          {label(t('core.describe'))}
          <Input
            value={description}
            onChangeText={(text) => {
              setDescription(text);
              clear('description');
            }}
            placeholder={t('core.describeExample')}
            multiline
            numberOfLines={4}
            maxLength={2000}
          />
          {problem('description')}
        </View>

        <View style={styles.field}>
          {label(t('core.where'))}
          <Input
            value={place}
            onChangeText={(text) => {
              setPlace(text);
              clear('place');
            }}
            placeholder={t('core.whereExample')}
            maxLength={200}
          />
          {problem('place')}
        </View>

        <View style={styles.field}>
          {label(t('core.when'))}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            {days.map((value) => (
              <Chip
                key={value}
                label={dayLabel(value)}
                selected={day === value}
                onPress={() => {
                  setDay(value);
                  clear('day');
                }}
              />
            ))}
          </ScrollView>
          {problem('day')}
        </View>

        {times.length ? (
          <View style={styles.field}>
            {label(t('core.time'))}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
              {times.map((value) => (
                <Chip key={value} label={value} selected={time === value} onPress={() => setTime(time === value ? '' : value)} />
              ))}
            </ScrollView>
          </View>
        ) : null}

        {showBudget ? (
          <View style={styles.field}>
            {label(t('core.budget'))}
            <View style={styles.budget}>
              {([
                ['core.lowestPrice', budgetMin, setBudgetMin],
                ['core.highestPrice', budgetMax, setBudgetMax],
              ] as const).map(([key, value, change]) => (
                <Input
                  key={key}
                  label={t(key)}
                  value={value}
                  onChangeText={(text) => {
                    change(text.replace(/\D/g, ''));
                    clear('budget');
                  }}
                  keyboardType="number-pad"
                  maxLength={10}
                  containerStyle={styles.fill}
                />
              ))}
            </View>
            {problem('budget')}
          </View>
        ) : null}

        <View style={styles.field}>
          {label(t('requests.simple.photos'))}
          <View style={styles.photos}>
            {photos.map((photo) => (
              <View key={photo.key}>
                <Image source={{ uri: photo.uri }} style={[styles.photo, photo.uploading && styles.uploading]} contentFit="cover" />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('requests.simple.removePhoto')}
                  hitSlop={10}
                  onPress={() => setPhotos((current) => current.filter((p) => p.key !== photo.key))}
                  style={[styles.remove, { backgroundColor: colors.danger }]}
                >
                  <X size={14} color={colors.white} />
                </Pressable>
              </View>
            ))}
            {photos.length < MAX_PHOTOS ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('core.addPhotos')}
                onPress={() => void addPhotos()}
                style={[styles.photo, styles.add, { borderColor: colors.border }]}
              >
                <ImagePlus size={24} color={colors.primaryDark} />
              </Pressable>
            ) : null}
          </View>
          {photoError ? <Notice message={photoError} tone="error" /> : null}
        </View>

        {send.isError ? <Notice message={toApiError(send.error).message} tone="error" /> : null}
        <Button
          label={t('core.sendRequest')}
          icon={<Send size={18} color={colors.white} />}
          onPress={submit}
          loading={send.isPending}
          disabled={photos.some((photo) => photo.uploading)}
          fullWidth
        />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { gap: spacing.md, paddingBottom: spacing.xxxl },
  form: { gap: spacing.xl },
  field: { gap: spacing.sm },
  fill: { flex: 1 },
  chosen: { minHeight: hit.min, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderRadius: radius.md, paddingLeft: spacing.md },
  option: { minHeight: hit.min, justifyContent: 'center', borderBottomWidth: borderWidth.thin, paddingHorizontal: spacing.sm },
  chips: { gap: spacing.sm },
  budget: { flexDirection: 'row', gap: spacing.md },
  photos: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  photo: { width: 72, height: 72, borderRadius: radius.md },
  uploading: { opacity: 0.4 },
  add: { borderWidth: borderWidth.thin, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center' },
  remove: { position: 'absolute', top: -6, right: -6, width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
