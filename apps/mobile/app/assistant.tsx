import { useI18n } from '@/src/i18n';
import { useMutation } from '@tanstack/react-query';
import { Send, Sparkles, Trash2 } from '@/src/components/icons';
import { type Href, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { Text } from '@/src/components/ui/Typography';
import { AppScreenHeader } from '@/src/components/ui/AppScreenHeader';
import { Avatar, Badge } from '@/src/components/ui/Badges';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Chip } from '@/src/components/ui/Chip';
import { ConfirmDialog } from '@/src/components/ui/ConfirmDialog';
import { IconButton } from '@/src/components/ui/IconButton';
import { Input } from '@/src/components/ui/Input';
import { Notice, type NoticeTone } from '@/src/components/ui/Notice';
import { Screen } from '@/src/components/ui/Screen';
import { EmptyState } from '@/src/components/ui/States';
import { RoleGuardLoading } from '@/src/components/layout/RoleGuardLoading';
import {
  parityCustomerApi,
  type AssistTurn,
  type CustomerAssistAction,
  type CustomerAssistResult,
} from '@/src/services/api/endpoints/parity-customer';
import { OfferCard, useOfferSentence } from '@/src/features/offers/OfferCard';
import { useOpenOffers } from '@/src/features/offers/useOpenOffers';
import { toApiError } from '@/src/services/api/errors';
import { useRoleGuard } from '@/src/hooks/useRoleGuard';
import { useTheme } from '@/src/theme/ThemeProvider';
import type { OpenOffer } from '@/src/types/api';
import { formatMoney } from '@/src/utils/format';
import { radius, spacing, typography } from '@/src/theme/metrics';

type Turn = {
  role: 'user' | 'assistant';
  text: string;
  result?: CustomerAssistResult;
  /** A live offer card. `text` stays empty: the words follow the offer. */
  offerId?: string;
};

/** Changes whenever the provider moved, so the client is told again. */
const offerNews = (offer: OpenOffer) => `${offer.state}:${offer.price}:${offer.revisionId ?? ''}`;

function asParams(payload: Record<string, unknown> = {}): Record<string, string> {
  return Object.fromEntries(
    Object.entries(payload)
      .filter(([, value]) => value !== undefined && value !== null && value !== '')
      .map(([key, value]) => [key, typeof value === 'object' ? JSON.stringify(value) : String(value)]),
  );
}

function toRoute(action: CustomerAssistAction, role?: string): Href | null {
  if (action.kind === 'open-offering') {
    const offeringId = action.payload?.offeringId;
    if (offeringId) return { pathname: '/provider/services', params: { offeringId: String(offeringId) } };
  }
  if (action.href) {
    try {
      const url = new URL(action.href, 'https://bii.local');
      const path = url.pathname;
      const params = Object.fromEntries(url.searchParams.entries());
      if (path === '/search') return { pathname: '/explore', params: { q: params.q ?? '' } };
      if (path === '/become-a-provider') return '/become-provider';
      if (path === '/bookings') {
        return (role === 'PROVIDER' ? '/provider' : '/requests') as Href;
      }
      if (path === '/provider/offerings') return '/provider/services';
      if (path.startsWith('/providers/')) return { pathname: '/provider/[id]', params: { id: path.split('/')[2] ?? '' } };
      if (path === '/requests/new') return { pathname: '/request/new', params: asParams(params) };
      if (path.startsWith('/requests/')) return { pathname: '/request/[id]', params: { id: path.split('/')[2] ?? '' } };
      if (path.startsWith('/bookings/')) return { pathname: '/booking/[id]', params: { id: path.split('/')[2] ?? '' } };
      const allowed = [
        '/disputes',
        '/saved-searches',
        '/account',
        '/messages',
        '/notifications',
        '/settings/personalization',
        '/availability',
        '/explore',
      ];
      return allowed.includes(path) ? (path as Href) : null;
    } catch {
      return null;
    }
  }
  const payload = action.payload ?? {};
  const params = asParams(payload);
  if (action.kind === 'prefill-request') return { pathname: '/request/new', params };
  if (action.kind === 'send-quote') {
    const id = payload.requestId ?? payload.id;
    return id
      ? {
          pathname: '/provider/request/[id]',
          params: asParams({
            id,
            price: payload.price,
            estimatedDuration: payload.estimatedDuration,
            description: payload.description,
          }),
        }
      : null;
  }
  if (action.kind === 'open-request') {
    const id = payload.requestId ?? payload.id;
    return id ? { pathname: '/request/[id]', params: { id: String(id) } } : null;
  }
  if (action.kind === 'open-booking') {
    const id = payload.bookingId ?? payload.id;
    return id ? { pathname: '/booking/[id]', params: { id: String(id) } } : null;
  }
  if (action.kind === 'toggle-availability') return '/availability';
  return null;
}

function TurnSuggestions({
  result,
  onQuestion,
  onAction,
  onService,
  onProvider,
}: {
  result: CustomerAssistResult;
  onQuestion: (question: string) => void;
  onAction: (action: CustomerAssistAction, route: Href) => void;
  onService: (id: string) => void;
  onProvider: (id: string) => void;
}) {
  const { t, workName } = useI18n();
  const { colors } = useTheme();
  const routes = result.actions
    .map((action, index) => ({ action, index, route: toRoute(action, result.role) }))
    .filter((item): item is { action: CustomerAssistAction; index: number; route: Href } => Boolean(item.route));
  const hasSuggestions =
    result.questions.length > 0 ||
    routes.length > 0 ||
    result.suggestions.services.length > 0 ||
    result.suggestions.providers.length > 0;
  if (!hasSuggestions) return null;

  return (
    <View style={[styles.suggestions, { borderColor: colors.border, backgroundColor: colors.surfaceAlt }]}>
      {result.questions.length ? (
        <View style={{ gap: spacing.sm }}>
          <Text style={[typography.caption, { color: colors.textMuted }]}>{t("ui.ask-next")}</Text>
          <View style={styles.chips}>
            {result.questions.map((question) => (
              <Chip key={question} label={question} tone="neutral" onPress={() => onQuestion(question)} />
            ))}
          </View>
        </View>
      ) : null}
      {routes.length ? (
        <View style={{ gap: spacing.sm }}>
          <Text style={[typography.caption, { color: colors.textMuted }]}>{t("booking.quickActions.title")}</Text>
          <View style={styles.chips}>
            {routes.map(({ action, index, route }) => (
              <Chip
                key={`${action.kind}-${index}`}
                label={action.label}
                tone="neutral"
                onPress={() => onAction(action, route)}
              />
            ))}
          </View>
        </View>
      ) : null}
      {result.suggestions.services.length ? (
        <View style={{ gap: spacing.sm }}>
          <Text style={[typography.caption, { color: colors.textMuted }]}>{t("provider.services.title")}</Text>
          {result.suggestions.services.map((service) => (
            <Card key={service.id} variant="muted" onPress={() => onService(service.id)}>
              <View style={styles.row}>
                <Text style={[typography.small, { color: colors.text, flex: 1 }]}>{workName(service.name)}</Text>
                <Badge label={`${service.providerCount} providers`} />
              </View>
            </Card>
          ))}
        </View>
      ) : null}
      {result.suggestions.providers.length ? (
        <View style={{ gap: spacing.sm }}>
          <Text style={[typography.caption, { color: colors.textMuted }]}>{t("ui.providers")}</Text>
          {result.suggestions.providers.map((provider) => (
            <Card key={provider.id} variant="muted" onPress={() => onProvider(provider.id)}>
              <View style={styles.row}>
                <Avatar uri={provider.avatarUrl} name={provider.businessName} size={36} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[typography.small, { color: colors.text }]}>{provider.businessName}</Text>
                  <Text style={[typography.caption, { color: colors.textMuted }]}>{provider.city ?? t("requests.simple.locationNotSet")}</Text>
                </View>
                  <Badge label={typeof provider.rating === 'number' && Number.isFinite(provider.rating) ? t('assistant.rating', { rating: provider.rating.toFixed(1) }) : t("providerCard.noRating")} />
              </View>
            </Card>
          ))}
        </View>
      ) : null}
    </View>
  );
}

export default function AssistantScreen() {
  const { t, workName } = useI18n();
  const { ready } = useRoleGuard(['CLIENT', 'PROVIDER']);
  const router = useRouter();
  const { colors } = useTheme();
  const [consent, setConsent] = useState(false);
  const [input, setInput] = useState('');
  const [turns, setTurns] = useState<Turn[]>([]);
  const [notice, setNotice] = useState<{ message: string; tone: NoticeTone } | null>(null);
  const [failedPrompt, setFailedPrompt] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<{ action: CustomerAssistAction; route: Href } | null>(null);
  const [clearConfirm, setClearConfirm] = useState(false);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  // Text that has already streamed in for the reply currently being generated.
  // Null means "not streaming"; an empty string keeps the thinking indicator up.
  const [streamingText, setStreamingText] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const streamedRef = useRef('');
  const scrollRef = useRef<ComponentRef<typeof ScrollView> | null>(null);

  const offerSentence = useOfferSentence();
  const { offers, refetch: refetchOffers } = useOpenOffers(ready);
  const [booked, setBooked] = useState<Record<string, { text: string; bookingId: string }>>({});
  // What the client was already told about each offer in this chat.
  const toldRef = useRef(new Map<string, string>());
  const [threadKey, setThreadKey] = useState(0);
  // Where the chat rests: the start of the newest price (or of the answer that
  // came with it), or the end when null.
  const restRef = useRef<'offer' | 'answer' | null>(null);
  const turnY = useRef<number[]>([]);
  const firstOffer = turns.length - [...turns].reverse().findIndex((turn) => !turn.offerId);
  const settle = () => requestAnimationFrame(() => {
    // findIndex is -1 when there are only offers: start with the first one.
    const start = firstOffer > turns.length ? 0 : restRef.current === 'answer' ? firstOffer - 1 : firstOffer;
    const y = turnY.current[start];
    if (restRef.current && y !== undefined) scrollRef.current?.scrollTo({ y, animated: true });
    else scrollRef.current?.scrollToEnd({ animated: true });
  });

  useEffect(() => () => abortRef.current?.abort(), []);

  /** Puts the card for each offer at the end of the chat, once per offer. */
  const showOffers = useCallback((list: OpenOffer[], rest: 'offer' | 'answer' = 'offer') => {
    if (list.length === 0) return;
    restRef.current = rest;
    list.forEach((offer) => toldRef.current.set(offer.id, offerNews(offer)));
    const ids = new Set(list.map((offer) => offer.id));
    setTurns((current) => [
      ...current.filter((turn) => !turn.offerId || !ids.has(turn.offerId)),
      ...list.map((offer): Turn => ({ role: 'assistant', text: '', offerId: offer.id })),
    ]);
  }, []);

  useEffect(() => {
    if (!ready) return;
    let cancelled = false;
    void parityCustomerApi.aiConversations.list()
      .then(async ({ conversations }) => {
        if (cancelled || conversations.length === 0) return;
        const latest = conversations[0];
        const detail = await parityCustomerApi.aiConversations.get(latest.id);
        if (cancelled) return;
        setActiveConversationId(latest.id);
        const earlier = detail.messages
          .filter((message) => message.role === 'user' || message.role === 'assistant')
          .map((message): Turn => ({ role: message.role as 'user' | 'assistant', text: message.content }));
        setTurns((current) => [...earlier, ...current.filter((turn) => turn.offerId)]);
      })
      .catch(() => {
        // The screen remains usable when signed-out or temporarily offline.
      });
    return () => { cancelled = true; };
  }, [ready]);

  const chat = useMutation({
    mutationFn: ({
      message,
      history,
      signal,
      conversationId,
    }: {
      message: string;
      history: AssistTurn[];
      signal: AbortSignal;
      conversationId: string | null;
    }) =>
      parityCustomerApi.customerAssistChatStream(
        { message, history, conversationId: conversationId ?? undefined, consentToProcess: true },
        {
          signal,
          onDelta: (delta) => {
            streamedRef.current += delta;
            setStreamingText(streamedRef.current);
          },
        },
      ),
    onSuccess: async (result, variables) => {
      if (variables.signal.aborted) return;
      setStreamingText(null);
      setTurns((current) => [...current, { role: 'assistant', text: result.reply, result }]);
      setFailedPrompt(null);
      setNotice(null);
      setInput('');
      if (result.offerIds?.length) {
        const current = (await refetchOffers()).data ?? offers;
        showOffers(current.filter((offer) => result.offerIds?.includes(offer.id)), 'answer');
      }
    },
    onError: (error, variables) => {
      if (variables.signal.aborted) {
        // Keep the partial answer visible rather than silently discarding it.
        const partial = streamedRef.current.trim();
        if (partial) {
          setTurns((current) => [...current, { role: 'assistant', text: `${partial}\n\n(${t('common.cancel')})` }]);
        }
        return;
      }
      setNotice({ message: toApiError(error).message, tone: 'error' });
      setFailedPrompt(variables.message);
    },
    onSettled: () => {
      setStreamingText(null);
      abortRef.current = null;
    },
  });

  // Tell the client about a new or changed price, but never in the middle of an
  // answer. Offers come from the API, so this needs neither the AI nor consent.
  useEffect(() => {
    if (chat.isPending) return;
    // After the client asks again, the next answer is news even if it is the same.
    offers.forEach((offer) => offer.state === 'ASKED' && toldRef.current.set(offer.id, offerNews(offer)));
    showOffers(
      offers
        .filter((offer) => offer.state !== 'ASKED' && toldRef.current.get(offer.id) !== offerNews(offer))
        .reverse(),
    );
  }, [offers, chat.isPending, threadKey, showOffers]);

  const stop = () => abortRef.current?.abort();

  const clearHistory = async () => {
    try {
      await parityCustomerApi.aiConversations.deleteAll();
    } catch (error) {
      setClearConfirm(false);
      setNotice({ message: toApiError(error).message, tone: 'error' });
      return;
    }
    setActiveConversationId(null);
    setTurns([]);
    toldRef.current.clear();
    setThreadKey((key) => key + 1);
    setClearConfirm(false);
    setNotice(null);
  };

  const send = async (text: string, retry = false) => {
    const message = text.trim();
    if (!message || chat.isPending) return;
    if (!consent) {
      setNotice({ message: t("ui.turn-on-ai-processing-consent"), tone: 'warning' });
      return;
    }
    restRef.current = null;
    const history: AssistTurn[] = turns.filter((turn) => !turn.offerId).map((turn) => ({ role: turn.role, text: turn.text })).slice(-8);
    let conversationId = activeConversationId;
    if (!conversationId) {
      try {
        const created = await parityCustomerApi.aiConversations.create(message.slice(0, 80));
        conversationId = created.conversation.id;
        setActiveConversationId(conversationId);
      } catch {
        conversationId = null;
      }
    }
    if (!retry) setTurns((current) => [...current, { role: 'user', text: message }]);
    setNotice(null);
    setFailedPrompt(null);
    streamedRef.current = '';
    setStreamingText('');
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    chat.mutate({ message, history, signal: controller.signal, conversationId });
  };

  const runAction = (action: CustomerAssistAction, route: Href) => {
    if (action.requiresConfirmation) setPendingAction({ action, route });
    else router.push(route);
  };

  if (!ready) return <RoleGuardLoading />;

  return (
    <KeyboardAvoidingView style={styles.keyboard} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Screen scroll={false} padded={false} edges={['top', 'bottom']} contentStyle={styles.root}>
        <AppScreenHeader
          title={t("ui.bii-assistant")}
          eyebrow={t("ui.guided-help")}
          subtitle={t("ui.english-kinyarwanda-fran-ais")}
          action={turns.some((turn) => !turn.offerId) ? (
            <IconButton
              icon={<Trash2 size={18} />}
              label={t("ui.clear")}
              onPress={() => setClearConfirm(true)}
              tone="danger"
              size={40}
            />
          ) : <Sparkles size={20} color={colors.primaryDark} />}
        />

        <Card>
          <View style={styles.consentRow}>
            <View style={{ flex: 1, gap: spacing.xs }}>
              <Text style={[typography.bodyStrong, { color: colors.text }]}>{t("ui.ai-processing-consent")}</Text>
              <Text style={[typography.caption, { color: colors.textMuted }]}>
                {t("ui.messages-and-relevant-account-context")}
              </Text>
            </View>
            <Switch
              value={consent}
              accessibilityLabel={t("ui.ai-processing-consent")}
              onValueChange={(value) => {
                setConsent(value);
                if (!value) setNotice({ message: t("ui.consent-is-off-turn-it"), tone: 'info' });
              }}
            />
          </View>
        </Card>

        <Notice message={notice?.message ?? null} tone={notice?.tone} />
        {failedPrompt ? (
          <Button
            label={t("ui.retry-last-question")}
            size="sm"
            variant="secondary"
            onPress={() => send(failedPrompt, true)}
          />
        ) : null}

        <ScrollView
          ref={scrollRef}
          style={styles.thread}
          contentContainerStyle={{ gap: spacing.md, paddingBottom: spacing.lg }}
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={settle}
        >
          {turns.length === 0 ? (
            <EmptyState
              icon={<Sparkles size={24} color={colors.primaryDark} />}
              title={t("ui.ask-a-question")}
              message={t("ui.ask-about-services-your-requests")}
            />
          ) : (
            turns.map((turn, index) => {
              const offer = turn.offerId ? offers.find((item) => item.id === turn.offerId) : undefined;
              const done = turn.offerId ? booked[turn.offerId] : undefined;
              const text = !turn.offerId ? turn.text : done?.text ?? (offer ? offerSentence(offer) : t('core.offerClosed'));
              return (
              <View key={turn.offerId ?? `${turn.role}-${index}`}
                onLayout={(event) => { turnY.current[index] = event.nativeEvent.layout.y; }} style={{ gap: spacing.sm }}>
                <View
                  style={[
                    styles.bubble,
                    {
                      backgroundColor: turn.role === 'user' ? colors.primary : colors.surface,
                      borderColor: colors.border,
                      alignSelf: turn.role === 'user' ? 'flex-end' : 'flex-start',
                    },
                  ]}
                >
                  <Text style={[typography.small, { color: turn.role === 'user' ? colors.textOnPrimary : colors.text }]}>
                    {text}
                  </Text>
                </View>
                {done ? (
                  <Button
                    label={t('core.offerOpenBooking')}
                    onPress={() => router.push({ pathname: '/booking/[id]', params: { id: done.bookingId } })}
                    fullWidth
                  />
                ) : offer ? (
                  <OfferCard
                    offer={offer}
                    onAccepted={(accepted, bookingId) =>
                      setBooked((all) => ({
                        ...all,
                        [accepted.id]: {
                          bookingId,
                          text: t('core.offerBooked', {
                            price: formatMoney(accepted.price, accepted.currency),
                            provider: accepted.providerName,
                          }),
                        },
                      }))
                    }
                    onChanged={() => { restRef.current = 'offer'; return refetchOffers(); }}
                    onAsk={() => { restRef.current = null; }}
                    onOpen={() => router.push({ pathname: '/request/[id]', params: { id: offer.requestId } })}
                  />
                ) : null}
                {turn.role === 'assistant' && turn.result ? (
                  <TurnSuggestions
                    result={turn.result}
                    onQuestion={(question) => send(question)}
                    onAction={runAction}
                    onService={(id) => router.push({ pathname: '/request/new', params: { serviceId: id } })}
                    onProvider={(id) => router.push({ pathname: '/provider/[id]', params: { id } })}
                  />
                ) : null}
              </View>
              );
            })
          )}
          {streamingText ? (
            <View
              style={[
                styles.bubble,
                { backgroundColor: colors.surface, borderColor: colors.border, alignSelf: 'flex-start' },
              ]}
            >
              <Text style={[typography.small, { color: colors.text }]}>{streamingText}</Text>
            </View>
          ) : null}
          {chat.isPending && !streamingText ? (
            <View style={styles.pending}>
              <ActivityIndicator color={colors.primaryDark} size="small" />
              <Text style={[typography.caption, { color: colors.textMuted }]}>{t("ui.assistant-is-thinking")}</Text>
            </View>
          ) : null}
        </ScrollView>

        <View style={[styles.composer, { borderTopColor: colors.border }]}>
          <Input
            value={input}
            onChangeText={setInput}
            placeholder={t("ui.ask-in-english-or-kinyarwanda")}
            editable={consent && !chat.isPending}
            multiline
            numberOfLines={2}
          />
          {chat.isPending ? (
            <Button
              label={t("common.cancel")}
              variant="secondary"
              onPress={stop}
              fullWidth
            />
          ) : (
            <Button
              label={t("ui.ask")}
              icon={<Send size={16} color={colors.textOnPrimary} />}
              disabled={!consent || !input.trim()}
              onPress={() => send(input)}
              fullWidth
            />
          )}
        </View>
        <ConfirmDialog
          visible={clearConfirm}
          title={t("ui.clear")}
          message={t("ui.your-saved-work-and-conversations")}
          confirmLabel={t("ui.clear")}
          onConfirm={() => void clearHistory()}
          onCancel={() => setClearConfirm(false)}
        />
        <ConfirmDialog
          visible={Boolean(pendingAction)}
          title={t("ui.confirm-this-action")}
          message={pendingAction?.action.summary
            ? `${pendingAction.action.label}: ${pendingAction.action.summary}`
            : `${pendingAction?.action.label ?? t("ui.action")} will be prepared for review.`}
          confirmLabel={t("language.continue")}
          onConfirm={() => {
            if (!pendingAction) return;
            const route = pendingAction.route;
            setPendingAction(null);
            router.push(route);
          }}
          onCancel={() => setPendingAction(null)}
        />
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  keyboard: { flex: 1 },
  root: { flex: 1, paddingHorizontal: spacing.lg, paddingTop: spacing.lg, paddingBottom: spacing.md, gap: spacing.md },
  consentRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  thread: { flex: 1 },
  bubble: { maxWidth: '85%', borderWidth: 1, borderRadius: radius.lg, padding: spacing.md },
  suggestions: { borderWidth: 1, borderRadius: radius.lg, padding: spacing.md, gap: spacing.md },
  pending: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  composer: { gap: spacing.sm, paddingTop: spacing.md, borderTopWidth: 1 },
});
