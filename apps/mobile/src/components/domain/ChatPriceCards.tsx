import { useState, type ReactNode } from 'react';
import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { CalendarDays, MapPin } from '@/src/components/icons';
import { Badge } from '@/src/components/ui/Badges';
import { useStatusLabels } from '@/src/i18n/status';
import type { OfferStatus } from '@/src/utils/offer-status';
import { Text, TextInput } from '@/src/components/ui/Typography';
import { useMoneyLabel } from '@/src/components/domain/Pricing';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { FieldLabel } from '@/src/components/ui/FieldLabel';
import { useI18n } from '@/src/i18n';
import { useTheme } from '@/src/theme/ThemeProvider';
import { radius, spacing, typography } from '@/src/theme/metrics';
import type { BookingItem, ChatMessage, PriceAgreement } from '@/src/types/api';

type OfferSource = {
  id: string;
  price: number;
  message?: string | null;
  description?: string | null;
  status?: string | null;
  proposedBy?: string | null;
};

const OFFER_LABELS = {
  WAITING: 'core.offerWaiting',
  ACCEPTED: 'core.offerAccepted',
  DECLINED: 'core.offerDeclined',
  REPLACED: 'core.offerReplaced',
  EXPIRED: 'core.offerExpired',
} as const;

/** When and where: part of every price, so nobody has to scroll back for it. */
function WhenAndWhere({ day, place }: { day?: string | null; place?: string | null }) {
  const { t, date } = useI18n();
  const { colors } = useTheme();
  const line = (icon: ReactNode, label: string, value: string) => (
    <View accessible accessibilityLabel={`${label}: ${value}`} style={styles.line}>
      {icon}
      <Text style={[typography.small, styles.lineText, { color: colors.text }]}>{value}</Text>
    </View>
  );
  return (
    <>
      {day
        ? line(<CalendarDays size={16} color={colors.textMuted} />, t('core.date'), date(day, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }))
        : null}
      {place ? line(<MapPin size={16} color={colors.textMuted} />, t('core.place'), place) : null}
    </>
  );
}

export function PriceOfferCard({
  message,
  status,
  mine,
  canAccept,
  canSuggest,
  busy,
  onAccept,
  onSuggest,
}: {
  message: Pick<ChatMessage, 'quote' | 'quoteRevision' | 'agreement'>;
  status: OfferStatus;
  mine: boolean;
  canAccept: boolean;
  canSuggest: boolean;
  busy: boolean;
  onAccept: () => void;
  onSuggest: (price: number, conditions: string) => void;
}) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const money = useMoneyLabel();
  const requiredLabel = t('common.required');
  const optionalLabel = t('common.optional');
  const [showSuggestion, setShowSuggestion] = useState(false);
  const [price, setPrice] = useState('');
  const [conditions, setConditions] = useState('');
  const source: OfferSource | null = message.quoteRevision ?? message.quote ?? null;
  if (!source) return null;
  const currency = message.quote?.currency ?? message.agreement?.currency ?? null;
  const amount = money(source.price, currency);
  const note = message.quoteRevision?.message ?? message.quote?.description ?? null;

  const submitSuggestion = () => {
    const value = Number(price);
    if (!price.trim() || !Number.isFinite(value) || value <= 0) return;
    onSuggest(value, conditions.trim());
    setPrice('');
    setConditions('');
    setShowSuggestion(false);
  };

  return (
    <View style={[styles.wrap, { alignSelf: mine ? 'flex-end' : 'flex-start' }]}>
      <Card variant="elevated" style={styles.card}>
        <View style={styles.head}>
          <Text style={[typography.eyebrow, { color: colors.primary }]}>{t('pricing.servicePriceOffer')}</Text>
          <Badge label={t(OFFER_LABELS[status])} tone={status === 'WAITING' ? 'warning' : status === 'ACCEPTED' ? 'success' : 'neutral'} />
        </View>
        <Text style={[typography.h3, { color: colors.text }]}>{amount}</Text>
        <WhenAndWhere day={message.quoteRevision?.proposedDate ?? message.quote?.proposedDate} place={message.quote?.place} />
        {note ? <Text style={[typography.small, { color: colors.textSecondary }]}>{note}</Text> : null}
        {canAccept || canSuggest ? (
          <View style={styles.actions}>
            {canAccept ? (
              <Button label={t('pricing.acceptPrice')} size="sm" loading={busy} onPress={onAccept} />
            ) : null}
            {canSuggest ? (
              <Button
                label={t('pricing.suggestAnotherPrice')}
                size="sm"
                variant="secondary"
                disabled={busy}
                onPress={() => setShowSuggestion((current) => !current)}
              />
            ) : null}
          </View>
        ) : null}
        {showSuggestion ? (
          <View style={styles.suggestion}>
            <FieldLabel label={t('pricing.yourPrice')} required />
            <TextInput
              accessibilityLabel={`${t('pricing.yourPrice')}, ${requiredLabel}`}
              placeholder={t('pricing.yourPrice')}
              placeholderTextColor={colors.textMuted}
              value={price}
              onChangeText={setPrice}
              keyboardType="numeric"
              style={[styles.input, { backgroundColor: colors.surfaceAlt, borderColor: colors.border, color: colors.text }]}
            />
            <FieldLabel label={t('pricing.conditions')} optional />
            <TextInput
              accessibilityLabel={`${t('pricing.conditions')}, ${optionalLabel}`}
              placeholder={t('pricing.conditions')}
              placeholderTextColor={colors.textMuted}
              value={conditions}
              onChangeText={setConditions}
              multiline
              style={[styles.input, styles.conditionsInput, { backgroundColor: colors.surfaceAlt, borderColor: colors.border, color: colors.text }]}
            />
            <Button
              label={t('pricing.sendSuggestion')}
              size="sm"
              loading={busy}
              disabled={!price.trim() || Number(price) <= 0}
              onPress={submitSuggestion}
            />
          </View>
        ) : null}
      </Card>
    </View>
  );
}

export function PriceAgreementCard({
  message,
  agreement: agreementProp,
  mine,
  place,
  booking,
  busy,
  onConfirm,
}: {
  message: ChatMessage;
  agreement?: PriceAgreement | null;
  mine: boolean;
  place?: string | null;
  /** Only on the newest booking card, so one chat never shows two different states. */
  booking?: BookingItem | null;
  busy: boolean;
  onConfirm: () => void;
}) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const money = useMoneyLabel();
  const router = useRouter();
  const statusLabels = useStatusLabels();
  const agreement = agreementProp ?? message.agreement;
  if (!agreement) return null;

  return (
    <View style={[styles.wrap, { alignSelf: mine ? 'flex-end' : 'flex-start' }]}>
      <Card variant="elevated" style={styles.card}>
        <Text style={[typography.eyebrow, { color: colors.primary }]}>
          {booking && booking.status !== 'ACCEPTED' ? statusLabels.booking(booking.status) : t('pricing.priceAgreed')}
        </Text>
        <Text style={[typography.caption, { color: colors.textMuted }]}>{t('pricing.finalAmount')}</Text>
        <Text style={[typography.h3, { color: colors.text }]}>
          {money(agreement.finalPrice, agreement.currency)}
        </Text>
        <WhenAndWhere day={booking?.scheduledAt} place={place} />
        {agreement.conditions ? <Text style={[typography.small, { color: colors.textSecondary }]}>{agreement.conditions}</Text> : null}
        {booking ? (
          <View style={styles.actions}>
            {booking.status === 'ACCEPTED' ? (
              <Button label={t('pricing.confirmBooking')} size="sm" loading={busy} onPress={onConfirm} />
            ) : null}
            <Button label={t('core.openBooking')} size="sm" variant="secondary" onPress={() => router.push(`/booking/${booking.id}`)} />
          </View>
        ) : null}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { maxWidth: '92%', width: '92%' },
  card: { gap: spacing.xs },
  head: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: spacing.xs },
  line: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.xs },
  lineText: { flex: 1, minWidth: 0 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.xs },
  suggestion: { gap: spacing.sm, marginTop: spacing.sm },
  input: { borderWidth: 1, borderRadius: radius.sm, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs },
  conditionsInput: { minHeight: 60, textAlignVertical: 'top' },
});
