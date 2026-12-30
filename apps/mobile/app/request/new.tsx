import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { ArrowLeft, CalendarDays, Check, ChevronDown, ImagePlus, LocateFixed, Send, X } from '@/src/components/icons';
import { UsualPrice } from '@/src/components/domain/PriceGuide';
import { BottomSheet } from '@/src/components/ui/BottomSheet';
import { Button } from '@/src/components/ui/Button';
import { Chip } from '@/src/components/ui/Chip';
import { IconButton } from '@/src/components/ui/IconButton';
import { SpeakKinyarwanda } from '@/src/components/domain/SpeakKinyarwanda';
import { Input } from '@/src/components/ui/Input';
import { MonthCalendar } from '@/src/components/ui/MonthCalendar';
import { Notice } from '@/src/components/ui/Notice';
import { Screen } from '@/src/components/ui/Screen';
import { SearchBar } from '@/src/components/ui/SearchBar';
import { Text } from '@/src/components/ui/Typography';
import { useCurrentLocation } from '@/src/hooks/useLocation';
import { keepDraft, readDraft } from '@/src/features/find/connect';
import { PLANS } from '@/src/features/plans/use-plans';
import { plansApi } from '@/src/services/api/endpoints/plans';
import { queryKeys, useProvider, useServices, useServiceSearch } from '@/src/hooks/queries';
import { useDebouncedValue } from '@/src/hooks/useDebouncedValue';
import { useI18n, type TranslationKey } from '@/src/i18n';
import { filesApi } from '@/src/services/api/endpoints/files';
import { requestsApi } from '@/src/services/api/endpoints/requests';
import { toApiError } from '@/src/services/api/errors';
import { useAppStore } from '@/src/stores/app.store';
import { useAuthStore } from '@/src/stores/auth.store';
import { useTheme } from '@/src/theme/ThemeProvider';
import { borderWidth, hit, radius, spacing, typography } from '@/src/theme/metrics';
import { formatBusinessName, isoDate } from '@/src/utils/format';

const MAX_PHOTOS = 5;
const SERVICES_SHOWN = 40;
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
    /** '1' when the client needs someone now. */
    | 'now'
    | 'draft',
    string
  >
>;

type Field = 'service' | 'description' | 'place' | 'day' | 'budget';

/** From the top of the page down, so the first thing missing is the one shown. */
const FIELDS: Field[] = ['service', 'description', 'place', 'day', 'budget'];

interface Photo {
  key: string;
  uri: string;
  /** The saved address, which the provider can open. */
  url?: string;
  uploading?: boolean;
}

function dayFromNow(days: number): string {
  const day = new Date();
  day.setDate(day.getDate() + days);
  return isoDate(day);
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

/** One short page, as on the website: what, where and when, then send. */
export default function NewRequestScreen() {
  const link = useLocalSearchParams<Params>();
  const params: Params = link.draft === '1' ? { ...readDraft(), ...link } : link;
  const router = useRouter();
  const queryClient = useQueryClient();
  const guest = useAuthStore((state) => state.status === 'anonymous');
  const { colors } = useTheme();
  const { t, date, workName, workTitle } = useI18n();
  const saved = useAppStore((state) => state.selectedLocation);
  const services = useServices();
  const provider = useProvider(params.providerId);

  const [serviceId, setServiceId] = useState(params.serviceId ?? '');
  const [choosing, setChoosing] = useState(false);
  const [serviceQuery, setServiceQuery] = useState('');
  // Knows that "plumber" and "umufotozi" mean a service, which its name does not say.
  const found = useServiceSearch({ q: useDebouncedValue(serviceQuery.trim(), 300), limit: 50 });
  const [description, setDescription] = useState(params.description ?? '');
  // Filled in from "Find for me": the place the client named there wins over the
  // saved one, and every value that will be sent is shown.
  const prepared = params.prepared === '1';
  const [place, setPlace] = useState(((prepared || params.draft) && params.locationLabel) || saved?.label || params.locationLabel || '');
  const [day, setDay] = useState(params.now === '1' ? dayFromNow(0) : params.preferredDate ?? '');
  const [urgent, setUrgent] = useState(params.now === '1');
  const [time, setTime] = useState(params.preferredTime ?? '');
  const today = dayFromNow(0);
  const tomorrow = dayFromNow(1);
  const [pickingDay, setPickingDay] = useState(false);
  // A saved page opened on another day is no longer "now".
  const now = urgent && day === today;
  const otherDay = Boolean(day) && day !== today && day !== tomorrow;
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
    const named = available.filter((service) => `${service.name} ${workName(service.name)}`.toLowerCase().includes(needle));
    if (named.length) return named;
    // The best first, as the server gives them.
    return (found.data?.items ?? []).flatMap(({ id }) => available.find((service) => service.id === id) ?? []);
  }, [found.data, params.providerId, provider.data, serviceQuery, services.data]);

  const givenTime = params.preferredTime;
  const times = givenTime ? [givenTime, ...TIMES.filter((value) => value !== givenTime)] : TIMES;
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
        preferredTime: now ? undefined : time || undefined,
        urgent: now || undefined,
        budgetMin: amount(budgetMin),
        budgetMax: amount(budgetMax),
        additionalNotes: params.additionalNotes || params.notes || undefined,
        attributeValues: parseAnswers(params.attributeValues),
        images: photos.length ? photos.map((photo) => photo.url ?? photo.key) : undefined,
      }),
    onSuccess: async (request) => {
      keepDraft({});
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
    if (!place.trim()) found.place = 'core.errorWhere';
    if (!day || day < today) found.day = 'core.errorWhen';
    if (budgetMin && budgetMax && Number(budgetMin) > Number(budgetMax)) found.budget = 'core.errorBudget';
    return found;
  };

  const scroller = useRef<ComponentRef<typeof ScrollView>>(null);
  const tops = useRef<Partial<Record<Field, number>>>({});
  const at = (field: Field) => ({
    onLayout: (event: LayoutChangeEvent) => {
      tops.current[field] = event.nativeEvent.layout.y;
    },
  });

  const showField = (field: Field) => scroller.current?.scrollTo({ y: Math.max((tops.current[field] ?? 0) - spacing.lg, 0), animated: true });

  const submit = () => {
    const found = missing();
    setErrors(found);
    const first = FIELDS.find((field) => found[field]);
    if (first) {
      showField(first);
      return;
    }
    if (!guest) {
      send.mutate();
      return;
    }
    // Kept while they make an account; the filled page is there when they return.
    keepDraft({
      ...(Object.fromEntries(Object.entries(params).filter(([, value]) => value)) as Record<string, string>),
      serviceId,
      description,
      locationLabel: place,
      preferredDate: day,
      preferredTime: time,
      now: now ? '1' : '',
      budgetMin,
      budgetMax,
    });
    router.push({ pathname: '/register', params: { redirect: '/request/new?draft=1' } });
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

  const pickDay = (value: string, soon = false) => {
    setDay(value);
    setUrgent(soon);
    setPickingDay(false);
    clear('day');
  };

  const problem = (field: Field) =>
    errors[field] ? (
      <Text accessibilityRole="alert" style={[typography.small, { color: colors.danger }]}>{t(errors[field])}</Text>
    ) : null;
  const label = (text: string) => <Text style={[typography.bodyStrong, { color: colors.text }]}>{text}</Text>;

  const businessName = formatBusinessName(provider.data?.businessName ?? '');
  const chosenService = workTitle(serviceName) || (offeringId ? t('requests.simple.selectedService') : '');

  return (
    <Screen scroll={false} padded={false} edges={['top', 'bottom']} contentStyle={styles.fill}>
      <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.top}>
          <IconButton icon={<ArrowLeft size={20} color={colors.text} />} label={t('requests.simple.goBack')} onPress={() => router.back()} />
        </View>

        <ScrollView ref={scroller} style={styles.fill} contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
          <View style={styles.tight}>
            <Text accessibilityRole="header" style={[typography.h1, { color: colors.text }]}>
              {businessName ? t('core.askName', { name: businessName }) : t('core.need')}
            </Text>
            <Text style={[typography.body, { color: colors.textSecondary }]}>{t(params.providerId ? 'core.needDirect' : 'core.needBody')}</Text>
          </View>
          {link.draft === '1' && !guest ? (
            <Notice message={t('core.readyToSend')} tone="success" />
          ) : prepared ? (
            <Notice message={t('core.prepared')} />
          ) : null}

        <View style={styles.field} {...at('service')}>
          {label(t('core.service'))}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={chosenService ? `${t('core.service')}: ${chosenService}` : t('core.chooseService')}
            accessibilityState={{ disabled: Boolean(offeringId) }}
            disabled={Boolean(offeringId)}
            onPress={() => setChoosing(true)}
            style={[styles.select, { borderColor: errors.service ? colors.danger : colors.border }]}
          >
            <Text style={[typography.body, styles.fill, { color: chosenService ? colors.text : colors.textMuted }]}>{chosenService || t('core.chooseService')}</Text>
            {offeringId ? <Check size={20} color={colors.success} /> : <ChevronDown size={20} color={colors.textMuted} />}
          </Pressable>
          {problem('service')}
          <UsualPrice short serviceId={serviceId} />
        </View>

        <View style={styles.field} {...at('description')}>
          {label(t('core.describe'))}
          <Input
            value={description}
            onChangeText={(text) => {
              setDescription(text);
              clear('description');
            }}
            placeholder={t('core.describeExample')}
            multiline
            numberOfLines={3}
            maxLength={2000}
          />
          {problem('description')}
          <SpeakKinyarwanda
            value={description}
            maxLength={2000}
            onChange={(text) => {
              setDescription(text);
              clear('description');
            }}
          />
        </View>

        {guest ? null : (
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
        )}

        <View style={styles.field} {...at('place')}>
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

        <View style={styles.field} {...at('day')}>
          {label(t('core.when'))}
          <View style={styles.dayChoices}>
            {[
              { key: 'now', name: t('core.askNow'), selected: now, press: () => pickDay(today, true) },
              { key: 'today', name: t('core.today'), selected: day === today && !now, press: () => pickDay(today) },
              { key: 'tomorrow', name: t('core.tomorrow'), selected: day === tomorrow, press: () => pickDay(tomorrow) },
              {
                key: 'other',
                name: otherDay ? date(`${day}T00:00:00`, { weekday: 'short', day: 'numeric', month: 'short' }) : t('core.pickDay'),
                selected: otherDay,
                press: () => {
                  setPickingDay(!pickingDay);
                  // The calendar opens below the button, often under the edge of the screen.
                  if (!pickingDay) setTimeout(() => showField('day'), 80);
                },
              },
            ].map(({ key, name, selected, press }) => (
              <Pressable
                key={key}
                accessibilityRole="button"
                accessibilityLabel={name}
                accessibilityState={{ selected, ...(key === 'other' ? { expanded: pickingDay } : {}) }}
                onPress={press}
                style={[styles.dayChoice, { borderColor: selected ? colors.night : colors.border, backgroundColor: selected ? colors.night : colors.background }]}
              >
                {key === 'other' ? <CalendarDays size={18} color={selected ? colors.white : colors.text} /> : null}
                <Text style={[typography.bodyStrong, { color: selected ? colors.white : colors.text }]} numberOfLines={1}>{name}</Text>
              </Pressable>
            ))}
          </View>
          {pickingDay ? <MonthCalendar value={day} onChange={(value) => pickDay(value)} /> : null}
          {now ? <Notice message={t('core.nowNote')} /> : null}
          {problem('day')}
        </View>

        {day && !now ? (
          <View style={styles.field}>
            {label(t('core.timeOptional'))}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
              <Chip label={t('core.anyTime')} selected={!time} onPress={() => setTime('')} />
              {times.map((value) => (
                <Chip key={value} label={value} selected={time === value} onPress={() => setTime(value)} />
              ))}
            </ScrollView>
          </View>
        ) : null}

        {showBudget ? (
          <View style={styles.field} {...at('budget')}>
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

        {send.isError ? <Notice message={toApiError(send.error).message} tone="error" /> : null}
        {!params.providerId && !offeringId ? (
          <Button label={t('core.chooseYourself')} variant="ghost" size="sm" onPress={() => router.push('/explore')} />
        ) : null}
        </ScrollView>

        <View style={[styles.bottom, { borderTopColor: colors.border, backgroundColor: colors.background }]}>
          <Button
            label={t('core.sendRequest')}
            icon={<Send size={18} />}
            onPress={submit}
            loading={send.isPending}
            disabled={photos.some((photo) => photo.uploading)}
            fullWidth
          />
          {guest ? <Text style={[typography.small, styles.center, { color: colors.textMuted }]}>{t('core.guestNext')}</Text> : null}
        </View>
      </KeyboardAvoidingView>

      <BottomSheet visible={choosing} title={t('core.chooseService')} onClose={() => setChoosing(false)}>
        <SearchBar outlined value={serviceQuery} onChangeText={setServiceQuery} placeholder={t('common.search')} />
        {options.slice(0, SERVICES_SHOWN).map((service) => (
          <Pressable
            key={service.id}
            accessibilityRole="button"
            accessibilityLabel={workName(service.name)}
            accessibilityState={{ selected: service.id === serviceId }}
            onPress={() => {
              setServiceId(service.id);
              setServiceQuery('');
              setChoosing(false);
              clear('service');
            }}
            style={[styles.option, { borderColor: colors.border }]}
          >
            <Text style={[typography.body, styles.fill, { color: colors.text }]}>{workName(service.name)}</Text>
            {service.id === serviceId ? <Check size={20} color={colors.success} /> : null}
          </Pressable>
        ))}
        {services.data && options.length === 0 ? (
          <Text style={[typography.small, styles.none, { color: colors.textMuted }]}>{t('requests.simple.serviceEmpty')}</Text>
        ) : null}
        {services.isError ? <Notice message={t('core.loadError')} tone="error" /> : null}
      </BottomSheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
  page: { padding: spacing.lg, paddingTop: spacing.sm, gap: spacing.xl, paddingBottom: spacing.xxl },
  tight: { gap: spacing.xs },
  bottom: { gap: spacing.sm, paddingHorizontal: spacing.lg, paddingTop: spacing.md, paddingBottom: spacing.sm, borderTopWidth: borderWidth.thin },
  center: { textAlign: 'center' },
  select: { minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderWidth: borderWidth.thin, borderRadius: radius.lg, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
  dayChoices: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  dayChoice: { flexGrow: 1, minHeight: 52, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderWidth: borderWidth.thin, borderRadius: radius.lg, paddingHorizontal: spacing.md },
  none: { paddingVertical: spacing.lg },
  field: { gap: spacing.sm },
  fill: { flex: 1, minWidth: 0 },
  option: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: spacing.sm, borderBottomWidth: borderWidth.thin, paddingHorizontal: spacing.sm },
  chips: { gap: spacing.sm },
  budget: { flexDirection: 'row', gap: spacing.md },
  photos: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  photo: { width: 72, height: 72, borderRadius: radius.md },
  uploading: { opacity: 0.4 },
  add: { borderWidth: borderWidth.thin, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center' },
  remove: { position: 'absolute', top: -6, right: -6, width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
