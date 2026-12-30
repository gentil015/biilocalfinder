import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import { MapPin } from '@/src/components/icons';
import { PlacePicker, type Place } from '@/src/components/domain/PlacePicker';
import { AppScreenHeader } from '@/src/components/ui/AppScreenHeader';
import { Card } from '@/src/components/ui/Card';
import { Screen } from '@/src/components/ui/Screen';
import { Text } from '@/src/components/ui/Typography';
import { useI18n } from '@/src/i18n';
import { useAppStore } from '@/src/stores/app.store';
import { useTheme } from '@/src/theme/ThemeProvider';
import { spacing, typography } from '@/src/theme/metrics';

/** Where the client looks for providers. Kept on this phone. */
export default function LocationScreen() {
  const { t } = useI18n();
  const router = useRouter();
  const { colors } = useTheme();
  const selected = useAppStore((state) => state.selectedLocation);
  const select = async (place: Place) => {
    await useAppStore.getState().setSelectedLocation(place);
    router.back();
  };

  return (
    <Screen contentStyle={{ gap: spacing.lg }}>
      <AppScreenHeader title={t('ui.choose-location')} subtitle={t('ui.nearby-results-follow-your-selected')} />
      {selected ? (
        <Card variant="muted" style={styles.row}>
          <MapPin size={18} color={colors.primaryDark} />
          <View style={styles.fill}>
            <Text style={[typography.caption, { color: colors.textMuted }]}>{t('ui.selected-location')}</Text>
            <Text style={[typography.bodyStrong, { color: colors.text }]}>{selected.label}</Text>
          </View>
        </Card>
      ) : null}
      <Card>
        <PlacePicker onPick={(place) => void select(place)} />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  fill: { flex: 1, gap: 2 },
});
