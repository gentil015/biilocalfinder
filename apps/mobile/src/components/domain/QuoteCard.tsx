import { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { CalendarDays, ChevronRight, Clock } from '@/src/components/icons';
import { Avatar, Badge } from '@/src/components/ui/Badges';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Fold } from '@/src/components/ui/Fold';
import { Input } from '@/src/components/ui/Input';
import { Press } from '@/src/components/ui/Press';
import { Text } from '@/src/components/ui/Typography';
import { useI18n } from '@/src/i18n';
import { useStatusLabels } from '@/src/i18n/status';
import { useTheme } from '@/src/theme/ThemeProvider';
import { spacing, typography } from '@/src/theme/metrics';
import type { QuoteItem } from '@/src/types/api';
import { formatBusinessName, formatMoney } from '@/src/utils/format';
import { openSuggestion } from '@/src/utils/job-journey';

/**
 * A provider's price. With `onBook` it can be answered: one clear yes, and the
 * other choices underneath.
 */
export function QuoteCard({
  quote,
  lowest = false,
  busy = false,
  onProvider,
  onBook,
  onDecline,
  onSuggest,
  onMessage,
}: {
  quote: QuoteItem;
  lowest?: boolean;
  busy?: boolean;
  onProvider?: () => void;
  onBook?: () => void;
  onDecline?: () => void;
  onSuggest?: (price: number) => void;
  onMessage?: () => void;
}) {
  const { t, date } = useI18n();
  const statusLabels = useStatusLabels();
  const { colors } = useTheme();
  const [suggesting, setSuggesting] = useState(false);
  const [price, setPrice] = useState('');
  const name = formatBusinessName(quote.provider?.businessName ?? t('provider.localProfessional'));
  const suggestion = openSuggestion(quote);
  const asked = suggestion?.proposedBy === 'CLIENT' ? suggestion : undefined;
  const changed = suggestion && !asked ? suggestion : undefined;
  const reviews = quote.provider?.reviewCount ?? 0;
  const when = changed?.proposedDate ?? quote.proposedDate;
  const long = changed?.estimatedDuration ?? quote.estimatedDuration;
  const small = [typography.small, { color: colors.textSecondary }];
  const lists = [
    ['core.included', quote.includedItems],
    ['ui.not-included', quote.excludedItems],
  ] as const;
  const more = Boolean(quote.materials || quote.includedItems?.length || quote.excludedItems?.length || quote.attachments?.length || quote.expiresAt);

  const person = (
    <View style={styles.row}>
      <Avatar uri={quote.provider?.avatarUrl ?? quote.provider?.logoUrl ?? quote.provider?.user?.avatarUrl} name={name} size={48} />
      <View style={styles.fill}>
        <Text style={[typography.bodyStrong, { color: colors.text }]} numberOfLines={1}>{name}</Text>
        <Text style={[typography.caption, { color: colors.textMuted }]}>
          {reviews > 0 && quote.provider?.rating
            ? `★ ${Number(quote.provider.rating).toFixed(1)} · ${t('provider.reviewCount', { count: reviews })}`
            : t('ui.new-provider')}
        </Text>
      </View>
      {onProvider ? <ChevronRight size={18} color={colors.textMuted} /> : <Badge label={statusLabels.quote(quote.status)} tone="neutral" />}
    </View>
  );

  return (
    <Card>
      {onProvider ? (
        <Press accessibilityRole="button" accessibilityLabel={`${name}. ${t('core.seeProfile')}`} onPress={onProvider}>{person}</Press>
      ) : (
        person
      )}

      <View style={styles.price}>
        <Text style={[typography.h1, { color: colors.text }]}>{formatMoney(changed?.price ?? quote.price, quote.currency)}</Text>
        {lowest ? <Badge label={t('core.lowest')} tone="success" /> : null}
        {changed ? <Badge label={t('core.newPrice')} tone="accent" /> : null}
      </View>
      {when || long ? (
        <View style={styles.facts}>
          {when ? (
            <View style={styles.fact}>
              <CalendarDays size={16} color={colors.textMuted} />
              <Text style={small}>{date(when, { weekday: 'short', day: 'numeric', month: 'short' })}</Text>
            </View>
          ) : null}
          {long ? (
            <View style={styles.fact}>
              <Clock size={16} color={colors.textMuted} />
              <Text style={small}>{String(long)}</Text>
            </View>
          ) : null}
        </View>
      ) : null}
      {changed?.message || quote.description ? (
        <Text style={[typography.body, { color: colors.textSecondary }]}>{changed?.message || quote.description}</Text>
      ) : null}
      {asked ? (
        <Text style={[typography.small, { color: colors.text }]}>{t('core.offerAsked', { provider: name, price: formatMoney(asked.price, quote.currency) })}</Text>
      ) : null}
      {more ? (
        <Fold title={t('core.moreDetails')}>
          {quote.materials ? <Text style={small}>{t('ui.materials')}: {quote.materials}</Text> : null}
          {lists.map(([label, items]) => (items?.length ? <Text key={label} style={small}>{t(label)}: {items.join(', ')}</Text> : null))}
          {quote.expiresAt ? <Text style={small}>{t('ui.valid-until')} {date(quote.expiresAt, { dateStyle: 'medium' })}</Text> : null}
          {quote.attachments?.map((file) =>
            file.url ? (
              <Button key={file.storageKey} label={file.fileName ?? t('ui.open')} variant="secondary" size="sm" onPress={() => void Linking.openURL(file.url!)} />
            ) : null,
          )}
        </Fold>
      ) : null}

      {onBook ? (
        <>
          <Button label={t('core.book', { price: formatMoney(changed?.price ?? quote.price, quote.currency) })} disabled={busy} onPress={onBook} fullWidth />
          <View style={styles.choices}>
            {onMessage ? <Button label={t('core.message')} variant="secondary" size="sm" onPress={onMessage} style={styles.choice} /> : null}
            {onSuggest && !asked ? (
              <Button label={t('core.offerAskLower')} variant="secondary" size="sm" onPress={() => setSuggesting((value) => !value)} style={styles.choice} />
            ) : null}
          </View>
          {suggesting && !asked ? (
            <View style={styles.suggest}>
              <Input
                label={`${t('core.priceYouWant')} (${quote.currency ?? 'RWF'})`}
                value={price}
                onChangeText={(text) => setPrice(text.replace(/\D/g, ''))}
                keyboardType="number-pad"
                maxLength={10}
              />
              <Button label={t('core.offerSendPrice')} size="sm" disabled={!Number(price)} loading={busy} onPress={() => onSuggest?.(Number(price))} />
            </View>
          ) : null}
          {onDecline ? <Button label={t('core.noThanks')} variant="ghost" size="sm" disabled={busy} onPress={onDecline} /> : null}
        </>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  fill: { flex: 1, minWidth: 0, gap: 2 },
  price: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
  facts: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.lg },
  fact: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  choice: { flexGrow: 1 },
  suggest: { gap: spacing.sm },
});
