import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { BellRing } from '@/src/components/icons';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Text } from '@/src/components/ui/Typography';
import { useI18n } from '@/src/i18n';
import { alertsStatus, askForAlerts, registerExpoPushToken } from '@/src/services/notifications/local';
import { cacheStore } from '@/src/services/storage/token-store';
import { useTheme } from '@/src/theme/ThemeProvider';
import { spacing, typography } from '@/src/theme/metrics';

const LATER_KEY = 'alerts-later';
const LATER_MS = 14 * 86_400_000;

/** Says what alerts are for before the phone asks: a "no" there is hard to undo. */
export function AlertsCard({ provider = false }: { provider?: boolean }) {
  const { t } = useI18n();
  const { colors } = useTheme();
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let gone = false;
    void (async () => {
      const [status, later] = await Promise.all([alertsStatus(), cacheStore.get<number>(LATER_KEY)]);
      if (!gone && status === 'ask' && Date.now() - (later ?? 0) > LATER_MS) setVisible(true);
    })();
    return () => {
      gone = true;
    };
  }, []);

  const later = () => {
    setVisible(false);
    void cacheStore.set(LATER_KEY, Date.now());
  };
  const accept = async () => {
    setBusy(true);
    const granted = await askForAlerts();
    if (granted) await registerExpoPushToken();
    setBusy(false);
    if (granted) setVisible(false);
    else later();
  };

  if (!visible) return null;
  return (
    <Card style={styles.card}>
      <View style={styles.row}>
        <View style={[styles.icon, { backgroundColor: colors.gold }]}>
          <BellRing size={22} color="#17181A" />
        </View>
        <View style={styles.fill}>
          <Text style={[typography.bodyStrong, { color: colors.text }]}>{t(provider ? 'core.alertsProviderTitle' : 'core.alertsClientTitle')}</Text>
          <Text style={[typography.small, { color: colors.textSecondary }]}>{t(provider ? 'core.alertsProviderBody' : 'core.alertsClientBody')}</Text>
        </View>
      </View>
      <View style={styles.row}>
        <View style={styles.fill}>
          <Button size="sm" label={t('core.alertsOn')} loading={busy} onPress={() => void accept()} />
        </View>
        <Button size="sm" label={t('core.alertsLater')} variant="secondary" onPress={later} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  fill: { flex: 1, minWidth: 0 },
  icon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
});
