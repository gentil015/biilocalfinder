import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { BackHandler, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { ArrowLeft, ArrowRight, CalendarDays, Check, ImagePlus, LocateFixed, MapPin, Send, Wallet, Wrench, X } from '@/src/components/icons';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Chip } from '@/src/components/ui/Chip';
import { IconButton } from '@/src/components/ui/IconButton';
import { Input } from '@/src/components/ui/Input';
import { Notice } from '@/src/components/ui/Notice';
import { Screen } from '@/src/components/ui/Screen';
import { SearchBar } from '@/src/components/ui/SearchBar';
import { Text } from '@/src/components/ui/Typography';
import { useCurrentLocation } from '@/src/hooks/useLocation';
import { readDraft } from '@/src/features/find/connect';
import { PLANS } from '@/src/features/plans/use-plans';
import { plansApi } from '@/src/services/api/endpoints/plans';
import { queryKeys, useProvider, useServices, useServiceSearch } from '@/src/hooks/queries';
import { useDebouncedValue } from '@/src/hooks/useDebouncedValue';
import { useI18n, type TranslationKey } from '@/src/i18n';
import { filesApi } from '@/src/services/api/endpoints/files';
import { requestsApi } from '@/src/services/api/endpoints/requests';
import { toApiError } from '@/src/services/api/errors';
import { useAppStore } from '@/src/stores/app.store';
import { useTheme } from '@/src/theme/ThemeProvider';
import { borderWidth, hit, radius, spacing, typography } from '@/src/theme/metrics';
import { formatBusinessName, formatMoney, formatServiceTitle } from '@/src/utils/format';

const MAX_PHOTOS = 5;
const SERVICES_SHOWN = 6;
const DAYS_AHEAD = 14;
const TIMES = Array.from({ length: 14 }, (_, hour) => `${String(7 + hour).padStart(2, '0')}:00`);

type Params = Partial<
  Record<
    | 'providerId'
    | 'photoUrl'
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
    /** The part of an event this request is for. */
    | 'planItemId'
    | 'draft',
    string
  >
>;

type Field = 'service' | 'description' | 'place' | 'day' | 'budget';

/** The questions on each page; the last page only shows the answers. */
const PAGE_OF: Record<Field, number> = { service: 0, description: 0, day: 1, place: 1, budget: 1 };
const LAST_PAGE = 2;

interface Photo {
  key: string;
  uri: string;
  /** The saved address, which the provider can open. */
  url?: string;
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

/** Three short pages: what, when and where, then a last look before sending. */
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
  // Knows that "plumber" and "umufotozi" mean a service, which its name does not say.
  const found = useServiceSearch({ q: useDebouncedValue(serviceQuery.trim(), 300), limit: 50 });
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
  const [photos, setPhotos] = useState<Photo[]>(() =>
    // A photo from the Ideas page goes with the request, so the provider sees what is wanted.
    params.photoUrl && /^https?:\/\//.test(params.photoUrl) ? [{ key: params.photoUrl, uri: params.photoUrl, url: params.photoUrl }] : [],
  );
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
    setServiceId((current) => (current && own.includes(current) ? current : own.length === 1 ? own[0] : ''));
  }, [params.providerId, offeringId, provider.data]);

  // When asking one provider, offer only what they actually do.
  const options = useMemo(() => {
    const own = provider.data?.serviceOfferings;
    const available = (services.data ?? []).filter(
      (service) => !params.providerId || !own?.length || own.some((item) => item.serviceId === service.id),
    );
    const needle = serviceQuery.trim().toLowerCase();
    if (!needle) return available;
    const named = available.filter((service) => service.name.toLowerCase().includes(needle));
    if (named.length) return named;
    // The best first, as the server gives them.
    return (found.data?.items ?? []).flatMap(({ id }) => available.find((service) => service.id === id) ?? []);
  }, [found.data, params.providerId, provider.data, serviceQuery, services.data]);

  // A day that came with the request goes first, where it can be seen.
  const givenDay = params.preferredDate && params.preferredDate > isoDay(1) ? params.preferredDate : null;
  const days = useMemo(() => {
    const list = Array.from({ length: DAYS_AHEAD }, (_, index) => isoDay(index));
    return givenDay ? [givenDay, ...list.filter((value) => value !== givenDay)] : list;
  }, [givenDay]);
  const givenTime = params.preferredTime;
  const times = givenTime ? [givenTime, ...TIMES.filter((value) => value !== givenTime)] : TIMES;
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
        images: photos.length ? photos.map((photo) => photo.url ?? photo.key) : undefined,
      }),
    onSuccess: async (request) => {
      if (params.planItemId) {
        // The request is sent; an event that misses its link must not look like a failure.
        await plansApi.updateItem(params.planItemId, { requestId: request.id }).catch(() => undefined);
        void queryClient.invalidateQueries({ queryKey: PLANS });
      }
      await queryClient.invalidateQueries({ queryKey: queryKeys.myRequests });
      router.replace({ pathname: '/request/[id]', params: { id: request.id } });
    },
  });

  const missing = () => {
    const found: Partial<Record<Field, TranslationKey>> = {};
    if (!serviceId && !offeringId) found.service = 'core.errorService';
    if (!description.trim()) found.description = 'core.errorWhat';
    if (!day || day < isoDay(0)) found.day = 'core.errorWhen';
    if (!place.trim()) found.place = 'core.errorWhere';
    if (budgetMin && budgetMax && Number(budgetMin) > Number(budgetMax)) found.budget = 'core.errorBudget';
    return found;
  };
  // What the assistant already filled in is only checked, not asked again.
  const [firstPage] = useState(() => {
    if (!prepared) return 0;
    const first = (Object.keys(missing()) as Field[]).map((field) => PAGE_OF[field]);
    return first.length ? Math.min(...first) : LAST_PAGE;
  });
  const [page, setPage] = useState(firstPage);
  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const goTo = (next: number) => {
    setErrors({});
    setPage(next);
    scroller.current?.scrollTo({ y: 0, animated: false });
  };
  const goBack = () => (page > 0 ? goTo(page - 1) : router.back());
  useEffect(() => {
    if (page === 0) return;
    const press = BackHandler.addEventListener('hardwareBackPress', () => {
      setErrors({});
      setPage(page - 1);
      return true;
    });
    return () => press.remove();
  }, [page]);

  const forward = () => {
    const found = missing();
    const here = (Object.keys(found) as Field[]).filter((field) => page === LAST_PAGE || PAGE_OF[field] === page);
    if (here.length) {
      const to = Math.min(...here.map((field) => PAGE_OF[field]));
      if (to !== page) goTo(to);
      setErrors(Object.fromEntries(here.map((field) => [field, found[field]])));
      return;
    }
    if (page < LAST_PAGE) goTo(page + 1);
    else send.mutate();
  };

  const here = useCurrentLocation();
  const useMyPlace = async () => {
    const found = await here.refresh();
    if (!found) return;
    setPlace(found.label);
    clear('place');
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
        setPhotos((current) => current.map((p) => (p.key === asset.uri ? { key: uploaded.key, uri: asset.uri, url: uploaded.url } : p)));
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

  const businessName = formatBusinessName(provider.data?.businessName ?? '');
  const budget = [budgetMin, budgetMax].filter((value, index, both) => value && both.indexOf(value) === index);
  const answers = [
    { key: 'service', page: 0, Icon: Wrench, label: t('core.service'), value: formatServiceTitle(serviceName) || t('core.errorService'), note: description.trim() },
    { key: 'day', page: 1, Icon: CalendarDays, label: t('core.day'), value: [day && dayLabel(day), time || t('core.anyTime')].filter(Boolean).join(', ') },
    { key: 'place', page: 1, Icon: MapPin, label: t('core.place'), value: place.trim() },
    ...(budget.length ? [{ key: 'budget', page: 1, Icon: Wallet, label: t('core.budget'), value: budget.map((value) => formatMoney(value)).join(' – ') }] : []),
  ];

  return (
    <Screen scroll={false} padded={false} edges={['top', 'bottom']} contentStyle={styles.fill}>
      <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.top}>
          <IconButton icon={<ArrowLeft size={20} color={colors.text} />} label={t('requests.simple.goBack')} onPress={goBack} />
          <View style={styles.progress} accessible accessibilityLabel={t('core.stepOf', { step: page + 1, total: LAST_PAGE + 1 })}>
            {[0, 1, 2].map((index) => (
              <View key={index} style={[styles.bar, { backgroundColor: index <= page ? colors.primary : colors.border }]} />
            ))}
          </View>
          <Text style={[typography.small, { color: colors.textMuted }]}>{page + 1}/{LAST_PAGE + 1}</Text>
        </View>

        <ScrollView ref={scroller} style={styles.fill} contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
          <View style={styles.tight}>
            {businessName ? <Text style={[typography.bodyStrong, { color: colors.textMuted }]}>{businessName}</Text> : null}
            <Text accessibilityRole="header" style={[typography.h1, { color: colors.text }]}>
              {t(page === 0 ? 'core.need' : page === 1 ? 'core.whenWhere' : 'core.checkSend')}
            </Text>
          </View>
          {prepared && page === firstPage ? <Notice message={t('core.prepared')} /> : null}

        {page === 0 ? (
          <>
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
              <SearchBar outlined value={serviceQuery} onChangeText={setServiceQuery} placeholder={t('core.chooseService')} />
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
          <Text style={[typography.small, { color: colors.textSecondary }]}>{t('core.describeHelp')}</Text>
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
          {label(t('core.photosOptional'))}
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

          </>
        ) : null}

        {page === 1 ? (
          <>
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

        <View style={styles.field}>
          {label(t('core.timeOptional'))}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            <Chip label={t('core.anyTime')} selected={!time} onPress={() => setTime('')} />
            {times.map((value) => (
              <Chip key={value} label={value} selected={time === value} onPress={() => setTime(value)} />
            ))}
          </ScrollView>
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
          <Button
            label={t('core.useMyPlace')}
            variant="secondary"
            size="sm"
            icon={<LocateFixed size={18} />}
            loading={here.loading}
            onPress={() => void useMyPlace()}
          />
          {here.error ? <Notice message={t('core.placeError')} tone="warning" /> : null}
          {problem('place')}
        </View>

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

          </>
        ) : null}

        {page === LAST_PAGE ? (
          <>
            <Card style={styles.answers}>
              {answers.map(({ key, page: to, Icon, label: name, value, note }, index) => (
                <View key={key} style={[styles.answer, index > 0 && { borderTopWidth: borderWidth.thin, borderTopColor: colors.border }]}>
                  <Icon size={20} color={colors.textMuted} />
                  <View style={styles.fill}>
                    <Text style={[typography.small, { color: colors.textMuted }]}>{name}</Text>
                    <Text style={[typography.bodyStrong, { color: colors.text }]}>{value}</Text>
                    {note ? <Text style={[typography.small, { color: colors.textSecondary }]} numberOfLines={4}>{note}</Text> : null}
                    {key === 'service' && photos.length ? (
                      <View style={[styles.photos, styles.smallPhotos]}>
                        {photos.map((photo) => <Image key={photo.key} source={{ uri: photo.uri }} style={styles.smallPhoto} contentFit="cover" />)}
                      </View>
                    ) : null}
                  </View>
                  <Pressable accessibilityRole="button" accessibilityLabel={`${t('core.change')}: ${name}`} onPress={() => goTo(to)} style={styles.change}>
                    <Text style={[typography.small, styles.underline, { color: colors.text }]}>{t('core.change')}</Text>
                  </Pressable>
                </View>
              ))}
            </Card>
            <Notice message={t(params.providerId ? 'core.needDirect' : 'core.needBody')} />
            {send.isError ? <Notice message={toApiError(send.error).message} tone="error" /> : null}
          </>
        ) : null}
        </ScrollView>

        <View style={[styles.bottom, { borderTopColor: colors.border, backgroundColor: colors.background }]}>
          <Button
            label={t(page === LAST_PAGE ? 'core.sendRequest' : 'common.next')}
            icon={page === LAST_PAGE ? <Send size={18} /> : <ArrowRight size={18} />}
            iconAfter={page !== LAST_PAGE}
            onPress={forward}
            loading={send.isPending}
            disabled={photos.some((photo) => photo.uploading)}
            fullWidth
          />
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
  progress: { flex: 1, flexDirection: 'row', gap: 6 },
  bar: { flex: 1, height: 5, borderRadius: radius.pill },
  page: { padding: spacing.lg, gap: spacing.xl, paddingBottom: spacing.xxl },
  tight: { gap: spacing.xs },
  bottom: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.sm, borderTopWidth: borderWidth.thin },
  answers: { padding: 0, gap: 0 },
  answer: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md, padding: spacing.lg },
  change: { minHeight: hit.min, justifyContent: 'flex-start', paddingLeft: spacing.sm },
  underline: { textDecorationLine: 'underline', fontWeight: '600' },
  smallPhotos: { gap: spacing.sm, marginTop: spacing.sm },
  smallPhoto: { width: 48, height: 48, borderRadius: radius.sm },
  field: { gap: spacing.sm },
  fill: { flex: 1, minWidth: 0 },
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
