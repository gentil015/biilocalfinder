import { useI18n } from '@/src/i18n';
import { ArrowRight, LocateFixed, MapPin, Search, Sparkles, X } from '@/src/components/icons';
import { useRouter } from 'expo-router';
import { useMemo, useRef, useState, type ComponentRef } from 'react';
import {
  ActivityIndicator,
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
import { ProviderCard } from '@/src/components/domain/ProviderCard';
import { Screen } from '@/src/components/ui/Screen';
import { useCurrentLocation } from '@/src/hooks/useLocation';
import { discoveryApi, type FindForMeProvider, type FindForMeResult } from '@/src/services/api/endpoints/discovery';
import { messagingApi } from '@/src/services/api/endpoints/messaging';
import { toApiError } from '@/src/services/api/errors';
import { useAuthStore } from '@/src/stores/auth.store';
import { useTheme } from '@/src/theme/ThemeProvider';
import { radius, spacing, typography } from '@/src/theme/metrics';

type Turn = { role: 'user' | 'assistant'; text: string };

const EXAMPLES = [
  'find.examplePainting',
  'find.exampleElectrician',
  'find.examplePhotographer',
  'find.examplePlumber',
] as const;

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

export default function FindForMeScreen() {
  const router = useRouter();
  const { t, locale } = useI18n();
  const { colors, borderWidth } = useTheme();
  const user = useAuthStore((state) => state.user);
  const currentLocation = useCurrentLocation();
  const scrollRef = useRef<ComponentRef<typeof ScrollView> | null>(null);

  const [message, setMessage] = useState('');
  const [turns, setTurns] = useState<Turn[]>([]);
  const [result, setResult] = useState<FindForMeResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [contacting, setContacting] = useState<string | null>(null);
  const useGps = Boolean(currentLocation.location);

  const language = useMemo<'en' | 'rw' | 'fr' | 'sw' | 'es'>(() => {
    return locale === 'rw' || locale === 'fr' || locale === 'sw' || locale === 'es' ? locale : 'en';
  }, [locale]);

  async function search(sentence: string) {
    const text = sentence.trim();
    if (!text || loading) return;
    setLoading(true);
    setError(null);
    const history = turns.filter((turn) => turn.role === 'user').slice(-6);
    const coords = useGps ? currentLocation.location : null;
    try {
      const response = await discoveryApi.findForMe({
        message: text,
        history,
        language,
        lat: coords?.latitude,
        lng: coords?.longitude,
        radiusKm: coords ? 25 : undefined,
        limit: 6,
      });
      setMessage('');
      setResult(response);
      setTurns((prev) => [...prev, { role: 'user', text }, { role: 'assistant', text: response.reply }]);
      requestAnimationFrame(() => scrollRef.current?.scrollToEnd({ animated: true }));
    } catch (err) {
      setError(toApiError(err).message || t('find.searchError'));
    } finally {
      setLoading(false);
    }
  }

  async function contact(provider: FindForMeProvider) {
    if (!result || contacting) return;
    if (!user) {
      router.push('/login');
      return;
    }
    setContacting(provider.id);
    setError(null);
    try {
      const latest = turns.filter((turn) => turn.role === 'user').at(-1)?.text ?? '';
      const conversation = await messagingApi.createConversation(provider.id, buildIntro(provider, result, latest));
      router.push(`/messages/${conversation.id}`);
    } catch (err) {
      setError(toApiError(err).message || t('find.contactError'));
    } finally {
      setContacting(null);
    }
  }

  const requestServiceId = result?.serviceId;
  const requestTitle = result?.serviceLabel;

  return (
    <Screen>
      <AppScreenHeader title={t('find.title')} />
      <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView ref={scrollRef} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
          <Text style={[typography.body, { color: colors.textMuted }]}>{t('find.subtitle')}</Text>

          <Card style={styles.card}>
            <TextInput
              accessibilityLabel={t('find.describe')}
              placeholder={t('find.placeholder')}
              placeholderTextColor={colors.textMuted}
              value={message}
              onChangeText={setMessage}
              multiline
              maxLength={500}
              style={[styles.input, { color: colors.text, backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}
            />
            <View style={styles.actionsRow}>
              <Chip
                label={useGps ? t('find.usingLocation') : t('find.useMyLocation')}
                selected={useGps}
                icon={useGps ? <X size={14} color={colors.primary} /> : <LocateFixed size={14} color={colors.textMuted} />}
                onPress={() => void currentLocation.refresh()}
              />
              <Button
                label={turns.length ? t('find.refineResults') : t('find.findProviders')}
                icon={loading ? undefined : <Sparkles size={16} color={colors.white} />}
                loading={loading}
                disabled={!message.trim() || loading}
                onPress={() => void search(message)}
              />
            </View>
          </Card>

          {turns.length === 0 && !loading ? (
            <View style={{ gap: spacing.sm }}>
              <Text style={[typography.caption, { color: colors.textMuted, textTransform: 'uppercase' }]}>
                {t('find.tryExample')}
              </Text>
              {EXAMPLES.map((key) => (
                <Card key={key} onPress={() => void search(t(key))} variant="flat">
                  <Text style={[typography.small, { color: colors.text }]}>{t(key)}</Text>
                </Card>
              ))}
            </View>
          ) : null}

          {loading ? (
            <View style={[styles.loadingBox, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}>
              <ActivityIndicator color={colors.primary} />
              <View style={{ flex: 1 }}>
                <Text style={[typography.small, { color: colors.text }]}>{t('find.understanding')}</Text>
                <Text style={[typography.caption, { color: colors.textMuted }]}>{t('find.searchingMarketplace')}</Text>
              </View>
            </View>
          ) : null}

          {error ? (
            <Text accessibilityRole="alert" style={[typography.small, { color: colors.danger }]}>
              {error}
            </Text>
          ) : null}

          {result && !loading ? (
            <View style={{ gap: spacing.sm }}>
              <Card style={[styles.replyCard, { borderColor: colors.border, borderWidth: borderWidth.thin }]}>
                <View style={styles.replyRow}>
                  <Sparkles size={18} color={colors.primary} />
                  <Text style={[typography.small, { color: colors.text, flex: 1 }]}>{result.reply}</Text>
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
              </Card>

              {result.providers.length ? (
                <Text style={[typography.bodyStrong, { color: colors.text }]}>
                  {t('find.matchingProviders')} · {result.total}{' '}
                  {result.total === 1 ? t('find.match') : t('find.matches')}
                </Text>
              ) : null}

              {result.providers.map((provider) => (
                <View key={provider.id} style={{ gap: spacing.xs }}>
                  <ProviderCard
                    provider={provider}
                    onPress={() => router.push({ pathname: '/provider/[id]', params: { id: provider.id } })}
                  />
                  <Button
                    label={t('find.messageWithIntro')}
                    variant="secondary"
                    loading={contacting === provider.id}
                    disabled={Boolean(contacting)}
                    onPress={() => void contact(provider)}
                  />
                </View>
              ))}

              {!result.exact && result.alternatives.length ? (
                <>
                  <Text style={[typography.bodyStrong, { color: colors.text }]}>{t('find.closestMatches')}</Text>
                  {result.alternatives.map((provider) => (
                    <View key={provider.id} style={{ gap: spacing.xs }}>
                      <ProviderCard
                        provider={provider}
                        onPress={() => router.push({ pathname: '/provider/[id]', params: { id: provider.id } })}
                      />
                      <Button
                        label={t('find.messageWithIntro')}
                        variant="secondary"
                        loading={contacting === provider.id}
                        disabled={Boolean(contacting)}
                        onPress={() => void contact(provider)}
                      />
                    </View>
                  ))}
                </>
              ) : null}

              {!result.exact ? (
                <Card style={{ gap: spacing.sm }}>
                  <Text style={[typography.bodyStrong, { color: colors.text }]}>{t('find.noExactMatch')}</Text>
                  {result.suggestions.map((suggestion) => (
                    <View key={suggestion} style={styles.suggestionRow}>
                      <Search size={14} color={colors.textMuted} />
                      <Text style={[typography.small, { color: colors.textMuted, flex: 1 }]}>{suggestion}</Text>
                    </View>
                  ))}
                  <Button
                    label={t('find.postRequest')}
                    variant="secondary"
                    onPress={() =>
                      router.push({
                        pathname: '/request/new',
                        params: requestServiceId
                          ? { serviceId: requestServiceId, ...(requestTitle ? { title: requestTitle } : {}) }
                          : {},
                      })
                    }
                  />
                </Card>
              ) : (
                <Button
                  label={t('find.postRequestToProviders')}
                  variant="secondary"
                  onPress={() =>
                    router.push({
                      pathname: '/request/new',
                      params: requestServiceId
                        ? { serviceId: requestServiceId, ...(requestTitle ? { title: requestTitle } : {}) }
                        : {},
                    })
                  }
                />
              )}

              <Text style={[typography.caption, { color: colors.textMuted }]}>{t('find.contactNote')}</Text>

              <View style={[styles.refineRow, { borderColor: colors.border }]}>
                <TextInput
                  accessibilityLabel={t('find.refineSearch')}
                  placeholder={t('find.refinePlaceholder')}
                  placeholderTextColor={colors.textMuted}
                  value={message}
                  onChangeText={setMessage}
                  style={[styles.refineInput, { color: colors.text }]}
                  maxLength={500}
                  onSubmitEditing={() => void search(message)}
                />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('find.refineResults')}
                  disabled={!message.trim() || loading}
                  onPress={() => void search(message)}
                  style={{ opacity: !message.trim() || loading ? 0.4 : 1 }}
                >
                  <ArrowRight size={20} color={colors.primary} />
                </Pressable>
              </View>
            </View>
          ) : null}
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { gap: spacing.md, padding: spacing.md, paddingBottom: spacing.xxl },
  card: { gap: spacing.sm },
  input: {
    minHeight: 88,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing.sm,
    textAlignVertical: 'top',
    fontSize: 15,
  },
  actionsRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  loadingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    padding: spacing.sm,
  },
  replyCard: { gap: spacing.sm },
  replyRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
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
  suggestionRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.xs },
  refineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: spacing.sm,
  },
  refineInput: { flex: 1, fontSize: 15, paddingVertical: spacing.xs },
});
