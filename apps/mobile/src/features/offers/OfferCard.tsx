import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Check, Minus } from '@/src/components/icons';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Input } from '@/src/components/ui/Input';
import { Notice } from '@/src/components/ui/Notice';
import { Text } from '@/src/components/ui/Typography';
import { useI18n, type TranslationKey } from '@/src/i18n';
import { requestsApi } from '@/src/services/api/endpoints/requests';
import { toApiError } from '@/src/services/api/errors';
import { useTheme } from '@/src/theme/ThemeProvider';
import { spacing, typography } from '@/src/theme/metrics';
import type { OpenOffer } from '@/src/types/api';
import { formatDate, formatMoney } from '@/src/utils/format';

const SENTENCES: Record<OpenOffer['state'], TranslationKey> = {
  NEW: 'core.offerNew',
  CHANGED: 'core.offerChanged',
  ASKED: 'core.offerAsked',
  AGREED: 'core.offerAgreed',
  KEPT: 'core.offerKept',
};

export function useOfferSentence() {
  const { t } = useI18n();
  return (offer: OpenOffer) =>
    t(offer.state === 'NEW' && offer.proposedDate ? 'core.offerNewOn' : SENTENCES[offer.state], {
      provider: offer.providerName,
      price: formatMoney(offer.askedPrice ?? offer.price, offer.currency),
      date: formatDate(offer.proposedDate, ''),
    });
}

/** One offer inside the Help chat. The booking is made only by the client's own tap on Accept. */
export function OfferCard({
  offer,
  onAccepted,
  onChanged,
  onOpen,
  onAsk,
}: {
  offer: OpenOffer;
  onAccepted: (offer: OpenOffer, bookingId: string) => void;
  /** Reloads the offers. Never rejects. */
  onChanged: () => Promise<unknown>;
  onOpen: () => void;
  /** The box for a lower price has opened. */
  onAsk: () => void;
}) {
  const { t } = useI18n();
  const { colors } = useTheme();
  const [asking, setAsking] = useState(false);
  const [price, setPrice] = useState('');
  const [busy, setBusy] = useState<'accept' | 'ask' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const amount = formatMoney(offer.price, offer.currency);

  const run = async (kind: 'accept' | 'ask', action: () => Promise<void>) => {
    if (busy) return;
    setBusy(kind);
    setError(null);
    try {
      await action();
    } catch (err) {
      setError(toApiError(err).message);
    }
    // Also after a refusal: the offer may have changed or closed meanwhile.
    await onChanged();
    setBusy(null);
  };

  const accept = () =>
    run('accept', async () => {
      const booking = await requestsApi.acceptQuote(offer.id, offer.revisionId ?? undefined);
      onAccepted(offer, booking.id);
    });

  const askLower = () => {
    const wanted = Number(price);
    if (!(wanted > 0 && wanted < offer.price)) {
      setError(t('core.offerNotLower'));
      return;
    }
    void run('ask', async () => {
      // A new price from us answers the one they suggested.
      if (offer.revisionId) await requestsApi.rejectRevision(offer.revisionId);
      await requestsApi.createRevision(offer.id, wanted);
      setAsking(false);
      setPrice('');
    });
  };

  return (
    <Card>
      <Text style={[typography.small, { color: colors.textSecondary }]}>{offer.requestTitle}</Text>
      <Text style={[typography.h2, { color: colors.primaryDark }]}>{amount}</Text>
      <Text style={[typography.bodyStrong, { color: colors.text }]}>
        {[offer.providerName, offer.estimatedDuration].filter(Boolean).join(' · ')}
      </Text>
      {offer.description ? (
        <Text numberOfLines={3} style={[typography.small, { color: colors.text }]}>{offer.description}</Text>
      ) : null}
      {offer.includedItems.map((item, index) => (
        <View key={`in-${index}`} style={styles.item}>
          <Check size={16} color={colors.success} />
          <Text style={[typography.small, styles.fill, { color: colors.text }]}>{item}</Text>
        </View>
      ))}
      {offer.excludedItems.map((item, index) => (
        <View key={`out-${index}`} style={styles.item}>
          <Minus size={16} color={colors.textMuted} />
          <Text style={[typography.small, styles.fill, { color: colors.textSecondary }]}>{t('ui.not-included')}: {item}</Text>
        </View>
      ))}
      <Notice message={error} tone="error" />
      <Button
        label={t('core.offerAccept', { price: amount })}
        loading={busy === 'accept'}
        disabled={busy !== null}
        onPress={() => void accept()}
        fullWidth
      />
      {offer.state !== 'ASKED' && !asking ? (
        <Button label={t('core.offerAskLower')} variant="secondary" disabled={busy !== null} onPress={() => { onAsk(); setAsking(true); }} fullWidth />
      ) : null}
      {offer.state !== 'ASKED' && asking ? (
        <>
          <Input
            label={`${t('pricing.yourPrice')} (${offer.currency})`}
            value={price}
            onChangeText={(value) => setPrice(value.replace(/\D/g, ''))}
            keyboardType="number-pad"
            maxLength={10}
          />
          <Button label={t('core.offerSendPrice')} variant="secondary" loading={busy === 'ask'} disabled={busy !== null || !price} onPress={askLower} fullWidth />
          <Button label={t('common.cancel')} variant="ghost" size="sm" disabled={busy !== null} onPress={() => { setAsking(false); setError(null); }} />
        </>
      ) : null}
      <Text style={[typography.small, { color: colors.textSecondary }]}>{t('core.offerWhatAccepting')}</Text>
      <Button label={t('core.offerFull')} variant="ghost" size="sm" onPress={onOpen} />
    </Card>
  );
}

const styles = StyleSheet.create({
  item: { flexDirection: 'row', gap: spacing.sm },
  fill: { flex: 1 },
});
