import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { BellRing, Repeat } from '@/src/components/icons';
import { EveryChips } from '@/src/components/domain/EveryChips';
import { BottomSheet } from '@/src/components/ui/BottomSheet';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Input } from '@/src/components/ui/Input';
import { useToast } from '@/src/components/ui/Toast';
import { Text } from '@/src/components/ui/Typography';
import { useReminderChange } from '@/src/features/growth/use-reminders';
import { useI18n } from '@/src/i18n';
import { growthApi, type EveryMonths } from '@/src/services/api/endpoints/growth';
import { useTheme } from '@/src/theme/ThemeProvider';
import { spacing, typography } from '@/src/theme/metrics';

/** After a finished job: ask the same person again, or be reminded later. */
export function AgainCard({
  bookingId,
  provider,
  title,
  ask,
}: {
  bookingId: string;
  provider: string;
  title: string;
  /** What the last request said, to start the next one with. */
  ask: Record<string, string>;
}) {
  const { t } = useI18n();
  const { colors } = useTheme();
  const router = useRouter();
  const { showToast } = useToast();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(title);
  const [every, setEvery] = useState<EveryMonths>(6);
  const add = useReminderChange(async () => {
    await growthApi.addReminder({ title: name.trim(), everyMonths: every, bookingId });
    setOpen(false);
    showToast(t('reminders.subtitle'), 'success');
  });

  return (
    <Card>
      <Text style={[typography.h3, { color: colors.text }]}>{t('again.title', { provider })}</Text>
      <Button label={t('again.button')} icon={<Repeat size={18} />} onPress={() => router.push({ pathname: '/request/new', params: ask })} fullWidth />
      <Button label={t('again.remind')} icon={<BellRing size={18} />} variant="secondary" onPress={() => setOpen(true)} fullWidth />
      <BottomSheet
        visible={open}
        title={t('again.remind')}
        onClose={() => setOpen(false)}
        footer={<Button label={t('core.save')} disabled={!name.trim()} loading={add.isPending} onPress={() => add.mutate(undefined)} fullWidth />}
      >
        <View style={styles.sheet}>
          <Input label={t('reminders.what')} value={name} onChangeText={setName} maxLength={80} />
          <Text style={[typography.bodyStrong, { color: colors.text }]}>{t('reminders.often')}</Text>
          <EveryChips value={every} onChange={setEvery} />
        </View>
      </BottomSheet>
    </Card>
  );
}

const styles = StyleSheet.create({ sheet: { gap: spacing.md } });
