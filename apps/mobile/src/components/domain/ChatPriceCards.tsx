import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text, TextInput } from '@/src/components/ui/Typography';
import { useMoneyLabel } from '@/src/components/domain/Pricing';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { FieldLabel } from '@/src/components/ui/FieldLabel';
import { useI18n } from '@/src/i18n';
import { useTheme } from '@/src/theme/ThemeProvider';
import { radius, spacing, typography } from '@/src/theme/metrics';
import type { ChatMessage, PriceAgreement } from '@/src/types/api';

type OfferSource = {
  id: string;
  price: number;
  message?: string | null;
  description?: string | null;
  status?: string | null;
  proposedBy?: string | null;
};

export function PriceOfferCard({
  message,
  mine,
  canAccept,
  canSuggest,
  busy,
  onAccept,
  onSuggest,
}: {
  message: ChatMessage;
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
        <Text style={[typography.eyebrow, { color: colors.primary }]}>{t('pricing.servicePriceOffer')}</Text>
        <Text style={[typography.h3, { color: colors.text }]}>{amount}</Text>
        <Text style={[typography.caption, { color: colors.textMuted }]}>{t('pricing.conditions')}</Text>
        <Text style={[typography.small, { color: colors.textSecondary }]}>{note || t('pricing.noConditions')}</Text>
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
  confirmed,
  canConfirm,
  busy,
  onConfirm,
}: {
  message: ChatMessage;
  agreement?: PriceAgreement | null;
  mine: boolean;
  confirmed: boolean;
  canConfirm: boolean;
  busy: boolean;
  onConfirm: () => void;
}) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const money = useMoneyLabel();
  const agreement = agreementProp ?? message.agreement;
  if (!agreement) return null;

  return (
    <View style={[styles.wrap, { alignSelf: mine ? 'flex-end' : 'flex-start' }]}>
      <Card variant="elevated" style={styles.card}>
        <Text style={[typography.eyebrow, { color: colors.primary }]}>
          {confirmed ? t('pricing.bookingConfirmed') : t('pricing.priceAgreed')}
        </Text>
        <Text style={[typography.caption, { color: colors.textMuted }]}>{t('pricing.finalAmount')}</Text>
        <Text style={[typography.h3, { color: colors.text }]}>
          {money(agreement.finalPrice, agreement.currency)}
        </Text>
        <Text style={[typography.caption, { color: colors.textMuted }]}>{t('pricing.conditions')}</Text>
        <Text style={[typography.small, { color: colors.textSecondary }]}>
          {agreement.conditions || t('pricing.noConditions')}
        </Text>
        {!confirmed && canConfirm ? (
          <View style={styles.actions}>
            <Button label={t('pricing.confirmBooking')} size="sm" loading={busy} onPress={onConfirm} />
          </View>
        ) : null}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { maxWidth: '92%', width: '92%' },
  card: { gap: spacing.xs },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.xs },
  suggestion: { gap: spacing.sm, marginTop: spacing.sm },
  input: { borderWidth: 1, borderRadius: radius.sm, paddingHorizontal: spacing.sm, paddingVertical: spacing.xs },
  conditionsInput: { minHeight: 60, textAlignVertical: 'top' },
});
