import { useI18n, type TranslationKey } from '@/src/i18n';
import {
  ArrowRight,
  FileText,
  Image as ImageIcon,
  LocateFixed,
  MapPin,
  MessageCircle,
  Search,
  Send,
  Sparkles,
  Wrench,
  X,
} from '@/src/components/icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Text, TextInput } from '@/src/components/ui/Typography';
import { AppScreenHeader } from '@/src/components/ui/AppScreenHeader';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Chip } from '@/src/components/ui/Chip';
import { IconButton } from '@/src/components/ui/IconButton';
import { Notice } from '@/src/components/ui/Notice';
import { Skeleton } from '@/src/components/ui/Skeleton';
import { ProviderCard } from '@/src/components/domain/ProviderCard';
import { Screen } from '@/src/components/ui/Screen';
import { keepDraft, prepareRequest, requestFromSearch } from '@/src/features/find/connect';
import { useCurrentLocation } from '@/src/hooks/useLocation';
import { discoveryApi, type FindForMeProvider, type FindForMeResult } from '@/src/services/api/endpoints/discovery';
import { messagingApi } from '@/src/services/api/endpoints/messaging';
import { toApiError } from '@/src/services/api/errors';
import { useAuthStore } from '@/src/stores/auth.store';
import { useTheme } from '@/src/theme/ThemeProvider';
import { radius, spacing, typography } from '@/src/theme/metrics';
import { truncate } from '@/src/utils/format';

type Turn = { role: 'user' | 'assistant'; text: string };

const EXAMPLES = [
  'find.examplePainting',
  'find.exampleElectrician',
  'find.examplePhotographer',
  'find.examplePlumber',
] as const;

const EXAMPLE_ICONS = [Sparkles, Wrench, ImageIcon, MapPin] as const;

// The API's own words. "Rated 4.5 (12)" and "5+ years experience" are left out:
// the card already shows the rating, and neither can be translated as a phrase.
const REASONS: Record<string, TranslationKey> = {
  'Matches provider name': 'find.reasonName',
  'Serves your area': 'find.reasonServesArea',
  'Very close to you': 'find.reasonClose',
  'Within your selected area': 'find.reasonInArea',
  'Available now': 'find.reasonAvailable',
  'Verified provider': 'find.reasonVerified',
};

function buildIntro(provider: FindForMeProvider, result: FindForMeResult, latest: string) {
  const service = result.serviceLabel || 'a service';
  const place = result.criteria.find((chip) => chip.key === 'location')?.value;
  const request = latest.trim().replace(/[.!?]+$/, '');
  return [
    `Hello ${provider.businessName},`,
    `I found your services on BII Localfinder. I am looking for ${service.toLowerCase()}${place ? ` in ${place}` : ''}.`,
    request ? `My request: ${request}.` : '',
    'Could you share your availability and a quotation?',
  ]
    .filter(Boolean)
    .join(' ');
}

function ProviderSkeleton() {
  return (
    <Card style={styles.skeletonCard}>
      <View style={styles.skeletonTop}>
        <Skeleton width={48} height={48} style={styles.skeletonAvatar} />
        <View style={styles.skeletonLines}>
          <Skeleton width="62%" height={14} />
          <Skeleton width="38%" height={11} />
        </View>
      </View>
      <Skeleton width="100%" height={11} />
      <Skeleton width="82%" height={11} />
    </Card>
  );
}

export default function FindForMeScreen() {
  const router = useRouter();
  const { t, locale } = useI18n();
  const { colors } = useTheme();
  const user = useAuthStore((state) => state.user);
  const currentLocation = useCurrentLocation();
  const scrollRef = useRef<ComponentRef<typeof ScrollView> | null>(null);
  const resultsYRef = useRef(0);

  const [message, setMessage] = useState('');
  const [turns, setTurns] = useState<Turn[]>([]);
  const [result, setResult] = useState<FindForMeResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [contacting, setContacting] = useState<string | null>(null);
  const [connecting, setConnecting] = useState<string | null>(null);

  const activeLocation = currentLocation.location;
  const useGps = Boolean(activeLocation);
  const canSend = Boolean(message.trim()) && !loading;
  const said = useMemo(() => turns.filter((turn) => turn.role === 'user').map((turn) => turn.text), [turns]);
  const latestQuery = said.at(-1) ?? '';
  const resultQuery = useMemo(() => {
    const q = result?.filters.q;
    return typeof q === 'string' ? q : '';
  }, [result]);
  const refineQuery = resultQuery || latestQuery;
  const locationChipLabel = currentLocation.loading
    ? t('find.locating')
    : activeLocation
      ? truncate(activeLocation.city || activeLocation.label.split(',')[0] || t('find.usingLocation'), 24)
      : t('find.useMyLocation');

  const language = useMemo<'en' | 'rw' | 'fr' | 'sw' | 'es'>(() => {
    return locale === 'rw' || locale === 'fr' || locale === 'sw' || locale === 'es' ? locale : 'en';
  }, [locale]);

  useEffect(() => {
    if (!result) return;
    const timer = setTimeout(() => {
      scrollRef.current?.scrollTo({
        y: Math.max(0, resultsYRef.current - spacing.sm),
        animated: true,
      });
    }, 60);
    return () => clearTimeout(timer);
  }, [result]);

  async function search(sentence: string) {
    const text = sentence.trim();
    if (!text || loading) return;
    Keyboard.dismiss();
    setLoading(true);
    setError(null);
    const history = turns.filter((turn) => turn.role === 'user').slice(-6);
    const coords = useGps ? activeLocation : null;
    try {
      const response = await discoveryApi.findForMe({
        message: text,
        history,
        language,
        lat: coords?.latitude,
        lng: coords?.longitude,
        radiusKm: coords ? 25 : undefined,
        limit: 3,
      });
      setMessage('');
      setResult(response);
      setTurns((prev) => [...prev, { role: 'user', text }, { role: 'assistant', text: response.reply }]);
    } catch (err) {
      setError(toApiError(err).message || t('find.searchError'));
    } finally {
      setLoading(false);
    }
  }

  // A sentence typed on Home is searched straight away, once.
  const handedOver = useLocalSearchParams<{ q?: string }>().q?.trim();
  const startedFor = useRef<string | null>(null);
  useEffect(() => {
    if (!handedOver || startedFor.current === handedOver) return;
    startedFor.current = handedOver;
    void search(handedOver);
    // Only the handed-over sentence may start a search here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handedOver]);

  async function contact(provider: FindForMeProvider) {
    if (!result || contacting || connecting) return;
    if (!user) {
      router.push('/login');
      return;
    }
    setContacting(provider.id);
    setError(null);
    try {
      const conversation = await messagingApi.createConversation(provider.id, buildIntro(provider, result, latestQuery));
      router.push(`/messages/${conversation.id}`);
    } catch (err) {
      setError(toApiError(err).message || t('find.contactError'));
    } finally {
      setContacting(null);
    }
  }

  async function connect(provider: FindForMeProvider) {
    if (!result || connecting || contacting) return;
    setConnecting(provider.id);
    setError(null);
    try {
      const params = await prepareRequest({ providerId: provider.id, result, said, language, signedIn: Boolean(user) });
      if (user) router.push({ pathname: '/request/new', params });
      else {
        keepDraft(params);
        router.push({ pathname: '/login', params: { redirect: '/request/new?draft=1' } });
      }
    } finally {
      setConnecting(null);
    }
  }

  function reset() {
    Keyboard.dismiss();
    setResult(null);
    setTurns([]);
    setMessage('');
    setError(null);
    requestAnimationFrame(() => scrollRef.current?.scrollTo({ y: 0, animated: true }));
  }

  function openRequest() {
    if (!result) return;
    router.push({ pathname: '/request/new', params: { ...requestFromSearch(result, said), prepared: '1' } });
  }

  const renderProvider = (provider: FindForMeProvider) => {
    const reasons = Object.keys(REASONS).filter((reason) => provider.matchReasons?.includes(reason)).slice(0, 3);
    return (
      <View key={provider.id} style={styles.providerBlock}>
        <ProviderCard
          provider={provider}
          onPress={() => router.push({ pathname: '/provider/[id]', params: { id: provider.id } })}
        />
        {reasons.length ? (
          <Text style={[typography.small, { color: colors.textSecondary }]}>
            {t('find.why')} {reasons.map((reason) => t(REASONS[reason])).join(' · ')}
          </Text>
        ) : null}
        <Button
          label={connecting === provider.id ? t('find.preparing') : t('find.connect')}
          size="sm"
          fullWidth
          icon={<Send size={16} color={colors.white} />}
          loading={connecting === provider.id}
          disabled={Boolean(connecting || contacting)}
          onPress={() => void connect(provider)}
        />
        <Button
          label={t('find.message')}
          variant="secondary"
          size="sm"
          fullWidth
          icon={<MessageCircle size={16} color={colors.primaryDark} />}
          loading={contacting === provider.id}
          disabled={Boolean(connecting || contacting)}
          onPress={() => void contact(provider)}
        />
      </View>
    );
  };

  return (
    <Screen scroll={false} padded={false} edges={['top', 'bottom']} contentStyle={styles.fill}>
      <View style={styles.header}>
        <AppScreenHeader title={t('find.title')} />
      </View>
      <KeyboardAvoidingView
        style={styles.fill}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          ref={scrollRef}
          style={styles.fill}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode={Platform.OS === 'ios' ? 'interactive' : 'on-drag'}
        >
          {!result ? (
            <>
              <View style={styles.intro}>
                <View style={[styles.introIcon, { backgroundColor: colors.goldSoft }]}>
                  <Sparkles size={18} color={colors.gold} />
                </View>
                <View style={styles.introText}>
                  <Text style={[typography.h3, { color: colors.text }]}>{t('find.describe')}</Text>
                  <Text style={[typography.small, { color: colors.textMuted }]}>{t('find.subtitle')}</Text>
                </View>
              </View>

              <Card variant="elevated" style={styles.composer}>
                <TextInput
                  accessibilityLabel={t('find.describe')}
                  placeholder={t('find.placeholder')}
                  placeholderTextColor={colors.textMuted}
                  value={message}
                  onChangeText={setMessage}
                  multiline
                  maxLength={500}
                  editable={!loading}
                  style={[
                    styles.input,
                    { color: colors.text, backgroundColor: colors.surfaceAlt, borderColor: colors.border },
                  ]}
                />
                <View style={styles.composerMeta}>
                  <View style={styles.locationSlot}>
                    <Chip
                      label={locationChipLabel}
                      selected={useGps}
                      disabled={currentLocation.loading}
                      icon={
                        currentLocation.loading ? (
                          <ActivityIndicator size="small" color={useGps ? colors.textOnPrimary : colors.textMuted} />
                        ) : useGps ? (
                          <MapPin size={14} color={colors.textOnPrimary} />
                        ) : (
                          <LocateFixed size={14} color={colors.textMuted} />
                        )
                      }
                      onPress={() => void currentLocation.refresh()}
                    />
                  </View>
                  {message.length > 0 ? (
                    <Text style={[typography.caption, { color: colors.textMuted }]}>{message.length}/500</Text>
                  ) : null}
                </View>
                {currentLocation.error && !useGps ? (
                  <Text style={[typography.caption, { color: colors.danger }]}>{t('find.locationError')}</Text>
                ) : null}
                <Button
                  label={t('find.findProviders')}
                  icon={loading ? undefined : <Sparkles size={16} color={colors.white} />}
                  loading={loading}
                  disabled={!message.trim() || loading}
                  fullWidth
                  onPress={() => void search(message)}
                />
              </Card>

              {error ? <Notice message={error} tone="error" /> : null}

              {turns.length === 0 && !loading ? (
                <View style={styles.examples}>
                  <Text style={[typography.eyebrow, { color: colors.textMuted }]}>{t('find.tryExample')}</Text>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    style={styles.exampleRail}
                    contentContainerStyle={styles.exampleRailContent}
                    keyboardShouldPersistTaps="handled"
                  >
                    {EXAMPLES.map((key, index) => {
                      const Icon = EXAMPLE_ICONS[index] ?? Sparkles;
                      return (
                        <Card
                          key={key}
                          onPress={() => {
                            setMessage(t(key));
                            void search(t(key));
                          }}
                          variant="elevated"
                          style={styles.exampleCard}
                          accessibilityLabel={t(key)}
                        >
                          <View style={[styles.exampleIcon, { backgroundColor: colors.goldSoft }]}>
                            <Icon size={17} color={colors.gold} />
                          </View>
                          <Text numberOfLines={3} style={[typography.small, { color: colors.text }]}>
                            {t(key)}
                          </Text>
                          <View style={styles.exampleFooter}>
                            <Text style={[typography.caption, styles.exampleCta, { color: colors.primary }]}>
                              {t('find.findProviders')}
                            </Text>
                            <ArrowRight size={14} color={colors.primary} />
                          </View>
                        </Card>
                      );
                    })}
                  </ScrollView>
                </View>
              ) : null}
            </>
          ) : null}

          {loading && !result ? (
            <View style={styles.loadingBlock}>
              <Card style={[styles.statusCard, { backgroundColor: colors.primarySoft, borderColor: colors.primarySoft }]}>
                <View style={[styles.statusIcon, { backgroundColor: colors.surface }]}>
                  <ActivityIndicator size="small" color={colors.primary} />
                </View>
                <View style={styles.statusText}>
                  <Text style={[typography.bodyStrong, { color: colors.text }]}>{t('find.understanding')}</Text>
                  <Text style={[typography.caption, { color: colors.textSecondary }]}>{t('find.searchingMarketplace')}</Text>
                </View>
              </Card>
              <ProviderSkeleton />
              <ProviderSkeleton />
            </View>
          ) : null}

          {result ? (
            <View
              style={styles.results}
              onLayout={(event) => {
                resultsYRef.current = event.nativeEvent.layout.y;
              }}
            >
              <View style={[styles.queryBar, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}>
                <Search size={16} color={colors.textMuted} />
                <Text numberOfLines={2} style={[typography.small, styles.queryText, { color: colors.text }]}>
                  {refineQuery}
                </Text>
                <IconButton
                  icon={<X size={16} color={colors.textMuted} />}
                  label={t('find.clear')}
                  variant="ghost"
                  size={36}
                  onPress={reset}
                />
              </View>

              {loading ? (
                <View style={styles.updating}>
                  <ActivityIndicator size="small" color={colors.primary} />
                  <Text style={[typography.caption, { color: colors.textMuted }]}>{t('find.searching')}</Text>
                </View>
              ) : null}

              <Card style={[styles.summary, { borderLeftColor: colors.gold }]}>
                <View style={styles.summaryRow}>
                  <View style={[styles.summaryIcon, { backgroundColor: colors.goldSoft }]}>
                    <Sparkles size={16} color={colors.gold} />
                  </View>
                  <Text style={[typography.small, styles.summaryText, { color: colors.text }]}>{result.reply}</Text>
                </View>
                {result.criteria.length ? (
                  <View style={styles.chips}>
                    {result.criteria.map((chip, index) => (
                      <View
                        key={`${chip.key}-${index}`}
                        style={[styles.criteria, { borderColor: colors.border, backgroundColor: colors.surfaceAlt }]}
                      >
                        {chip.key === 'location' ? <MapPin size={12} color={colors.textMuted} /> : null}
                        <Text style={[typography.caption, { color: colors.text }]}>
                          {chip.name ? `${chip.name}: ${chip.value}` : chip.value}
                        </Text>
                      </View>
                    ))}
                  </View>
                ) : null}
                {refineQuery && (result.providers.length > 0 || result.alternatives.length > 0 || result.criteria.length > 0) ? (
                  <Pressable
                    accessibilityRole="link"
                    onPress={() =>
                      router.push({ pathname: '/explore', params: { q: refineQuery } })
                    }
                    style={({ pressed }) => [
                      styles.searchLink,
                      { borderTopColor: colors.border },
                      pressed && styles.pressed,
                    ]}
                  >
                    <Search size={15} color={colors.primary} />
                    <Text style={[typography.caption, styles.searchLinkText, { color: colors.primary }]}>
                      {t('find.openInSearch')}
                    </Text>
                    <ArrowRight size={15} color={colors.primary} />
                  </Pressable>
                ) : null}
              </Card>

              {result.providers.length ? (
                <>
                  <View style={styles.sectionRow}>
                    <Text style={[typography.h3, styles.sectionTitle, { color: colors.text }]}>
                      {t('find.matchingProviders')}
                    </Text>
                    <View style={[styles.countPill, { backgroundColor: colors.goldSoft }]}>
                      <Text style={[typography.caption, styles.countText, { color: colors.primaryDark }]}>
                        {result.total} {result.total === 1 ? t('find.match') : t('find.matches')}
                      </Text>
                    </View>
                  </View>
                  <View style={styles.providerList}>{result.providers.map(renderProvider)}</View>
                </>
              ) : null}

              {!result.exact && result.alternatives.length ? (
                <>
                  <Text style={[typography.h3, { color: colors.text }]}>{t('find.closestMatches')}</Text>
                  <View style={styles.providerList}>{result.alternatives.map(renderProvider)}</View>
                </>
              ) : null}

              {!result.exact && (result.providers.length > 0 || result.alternatives.length > 0 || result.criteria.length > 0) ? (
                <Card style={styles.noExact}>
                  <Text style={[typography.bodyStrong, { color: colors.text }]}>{t('find.noExactMatch')}</Text>
                  {result.suggestions.map((suggestion) => (
                    <View key={suggestion} style={styles.suggestionRow}>
                      <Search size={14} color={colors.textMuted} />
                      <Text style={[typography.small, styles.suggestionText, { color: colors.textSecondary }]}>
                        {suggestion}
                      </Text>
                    </View>
                  ))}
                  <Button
                    label={t('find.postRequest')}
                    variant="secondary"
                    fullWidth
                    icon={<FileText size={16} color={colors.primaryDark} />}
                    onPress={openRequest}
                  />
                </Card>
              ) : result.exact ? (
                <Button
                  label={t('find.postRequestToProviders')}
                  variant="secondary"
                  fullWidth
                  icon={<FileText size={16} color={colors.primaryDark} />}
                  onPress={openRequest}
                />
              ) : (
                <Card style={styles.noExact}>
                  <Text style={[typography.bodyStrong, { color: colors.text }]}>{t('find.describe')}</Text>
                  <Text style={[typography.small, { color: colors.textSecondary }]}>
                    {t('find.subtitle')}
                  </Text>
                </Card>
              )}

              <Text style={[typography.caption, styles.contactNote, { color: colors.textMuted }]}>
                {t('find.contactNote')}
              </Text>
            </View>
          ) : null}
        </ScrollView>

        {result ? (
          <View style={[styles.footer, { borderTopColor: colors.border, backgroundColor: colors.surface }]}>
            {error ? <Notice message={error} tone="error" /> : null}
            <View style={[styles.footerField, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}>
              <TextInput
                accessibilityLabel={t('find.refineSearch')}
                placeholder={t('find.refinePlaceholder')}
                placeholderTextColor={colors.textMuted}
                value={message}
                onChangeText={setMessage}
                style={[styles.footerInput, { color: colors.text }]}
                maxLength={500}
                returnKeyType="send"
                onSubmitEditing={() => {
                  if (canSend) void search(message);
                }}
              />
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('find.refineResults')}
                accessibilityState={{ disabled: !canSend, busy: loading }}
                disabled={!canSend}
                onPress={() => void search(message)}
                style={({ pressed }) => [
                  styles.sendButton,
                  { backgroundColor: canSend ? colors.primary : colors.borderStrong },
                  pressed && styles.pressed,
                  !canSend && styles.sendDisabled,
                ]}
              >
                {loading ? (
                  <ActivityIndicator size="small" color={colors.white} />
                ) : (
                  <ArrowRight size={18} color={colors.white} />
                )}
              </Pressable>
            </View>
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  header: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm },
  content: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.xxl, gap: spacing.lg },
  intro: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  introIcon: { width: 40, height: 40, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  introText: { flex: 1, gap: spacing.xs },
  composer: { gap: spacing.md, borderRadius: radius.xl, padding: spacing.lg },
  input: {
    minHeight: 104,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing.lg,
    textAlignVertical: 'top',
    fontSize: 16,
    lineHeight: 23,
  },
  composerMeta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  locationSlot: { flexShrink: 1 },
  examples: { gap: spacing.sm },
  exampleRail: { marginHorizontal: -spacing.lg },
  exampleRailContent: { paddingHorizontal: spacing.lg, gap: spacing.md },
  exampleCard: { width: 264, minHeight: 160, gap: spacing.sm, borderRadius: radius.xl },
  exampleIcon: { width: 32, height: 32, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  exampleFooter: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginTop: spacing.xs },
  exampleCta: { fontWeight: '700' },
  loadingBlock: { gap: spacing.md },
  statusCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, borderRadius: radius.xl },
  statusIcon: { width: 40, height: 40, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  statusText: { flex: 1, gap: 2 },
  skeletonCard: { gap: spacing.md, borderRadius: radius.xl },
  skeletonTop: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  skeletonAvatar: { borderRadius: radius.pill },
  skeletonLines: { flex: 1, gap: spacing.sm },
  results: { gap: spacing.md },
  queryBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    paddingLeft: spacing.md,
    paddingRight: 4,
    paddingVertical: 4,
  },
  queryText: { flex: 1 },
  updating: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs, paddingHorizontal: spacing.xs },
  summary: { gap: spacing.md, borderLeftWidth: 3, borderRadius: radius.xl },
  summaryRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  summaryIcon: { width: 30, height: 30, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  summaryText: { flex: 1, lineHeight: 20 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  criteria: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
  },
  searchLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: spacing.sm,
  },
  searchLinkText: { flex: 1, fontWeight: '700' },
  sectionRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.xs },
  sectionTitle: { flex: 1 },
  countPill: { borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 4 },
  countText: { fontWeight: '700' },
  providerList: { gap: spacing.md },
  providerBlock: { gap: spacing.sm },
  noExact: { gap: spacing.md, borderRadius: radius.xl },
  suggestionRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  suggestionText: { flex: 1 },
  contactNote: { textAlign: 'center', paddingHorizontal: spacing.md },
  footer: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    paddingBottom: spacing.sm,
    gap: spacing.sm,
  },
  footerField: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    paddingLeft: spacing.lg,
    paddingRight: 5,
    paddingVertical: 5,
  },
  footerInput: { flex: 1, fontSize: 15, paddingVertical: spacing.xs },
  sendButton: { width: 40, height: 40, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  sendDisabled: { opacity: 0.6 },
  pressed: { opacity: 0.8 },
});
