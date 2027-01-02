import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { TradePicture } from '@/src/components/domain/TradeTile';
import { Button } from '@/src/components/ui/Button';
import { Card, SectionHeader } from '@/src/components/ui/Card';
import { Text } from '@/src/components/ui/Typography';
import { useI18n } from '@/src/i18n';
import type { SearchedTrade } from '@/src/services/api/endpoints/discovery';
import { useTheme } from '@/src/theme/ThemeProvider';
import { spacing, typography } from '@/src/theme/metrics';

/** Nobody was found, but we do have this kind of work: a way to ask for it. */
export function SearchedTrades({ trades }: { trades: SearchedTrade[] }) {
  const { t, workName } = useI18n();
  const router = useRouter();
  const { colors } = useTheme();
  return (
    <View style={styles.section}>
      <SectionHeader title={t('core.tradeAsk')} subtitle={t('core.tradeAskBody')} />
      {trades.map((trade) => (
        <Card key={trade.slug} style={styles.card}>
          <TradePicture of={[trade.name, trade.slug]} size={84} />
          <View style={styles.words}>
            <Text style={[typography.bodyStrong, { color: colors.text }]}>{workName(trade.name)}</Text>
            <Button
              label={t('core.askPrice')}
              accessibilityLabel={`${t('core.askPrice')}: ${workName(trade.name)}`}
              size="sm"
              onPress={() => router.push({ pathname: '/request/new', params: { serviceId: trade.serviceId } })}
            />
          </View>
        </Card>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.md },
  card: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  words: { flex: 1, alignItems: 'flex-start', gap: spacing.sm },
});
