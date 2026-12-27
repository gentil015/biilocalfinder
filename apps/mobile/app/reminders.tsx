import { Redirect, useRouter } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, StyleSheet, View } from 'react-native';
import { BellRing, Plus, Trash2 } from '@/src/components/icons';
import { EveryChips } from '@/src/components/domain/EveryChips';
import { TradeTile } from '@/src/components/domain/TradeTile';
import { PageHero } from '@/src/components/layout/PageHero';
import { BottomSheet } from '@/src/components/ui/BottomSheet';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Chip } from '@/src/components/ui/Chip';
import { IconButton } from '@/src/components/ui/IconButton';
import { Input } from '@/src/components/ui/Input';
import { Screen } from '@/src/components/ui/Screen';
import { ListSkeleton } from '@/src/components/ui/Skeleton';
import { ErrorState } from '@/src/components/ui/States';
import { Text } from '@/src/components/ui/Typography';
import { useReminderChange, useReminders } from '@/src/features/growth/use-reminders';
import { useI18n } from '@/src/i18n';
import { growthApi, type EveryMonths, type HomeReminder } from '@/src/services/api/endpoints/growth';
import { useAuthStore } from '@/src/stores/auth.store';
import { useTheme } from '@/src/theme/ThemeProvider';
import { spacing, typography } from '@/src/theme/metrics';
import { formatBusinessName } from '@/src/utils/format';

/** Common jobs at home, how often most homes need them, and the word that finds their picture. */
const IDEAS = [
  { key: 'tank', every: 6, trade: 'water' },
  { key: 'deep', every: 3, trade: 'clean' },
  { key: 'pipes', every: 12, trade: 'pipe' },
  { key: 'electric', every: 12, trade: 'electric' },
  { key: 'paint', every: 12, trade: 'paint' },
] as const;

export default function RemindersScreen() {
  const router = useRouter();
  const { t, date } = useI18n();
  const { colors } = useTheme();
  const status = useAuthStore((state) => state.status);
  const reminders = useReminders();
  const [title, setTitle] = useState<string | null>(null);
  const [every, setEvery] = useState<EveryMonths>(6);
  const add = useReminderChange(async (name: string) => {
    await growthApi.addReminder({ title: name, everyMonths: every });
    setTitle(null);
  });
  const change = useReminderChange(({ id, months }: { id: string; months: EveryMonths }) => growthApi.changeReminder(id, months));
  const remove = useReminderChange((id: string) => growthApi.removeReminder(id));
  if (status === 'anonymous') return <Redirect href={{ pathname: '/login', params: { redirect: '/reminders' } }} />;

  const taken = new Set(reminders.data?.map((reminder) => reminder.title));
  const ideas = IDEAS.map((idea) => ({ ...idea, title: t(`reminders.idea.${idea.key}`) })).filter((idea) => !taken.has(idea.title));
  const start = (name = '', months: EveryMonths = 6) => {
    setEvery(months);
    setTitle(name);
  };
  const open = (reminder: HomeReminder) =>
    reminder.provider
      ? router.push({ pathname: '/request/new', params: { providerId: reminder.provider.id, ...(reminder.serviceId ? { serviceId: reminder.serviceId } : {}) } })
      : router.push({ pathname: '/find', params: { q: reminder.title } });

  return (
    <Screen
      padded={false}
      contentStyle={styles.page}
      refreshControl={<RefreshControl refreshing={reminders.isRefetching} onRefresh={() => void reminders.refetch()} tintColor={colors.text} />}
    >
      <PageHero back title={t('reminders.title')} subtitle={t('reminders.subtitle')} />
      <View style={styles.body}>
        {reminders.isError ? <ErrorState message={t('core.loadError')} onRetry={() => void reminders.refetch()} /> : null}
        {reminders.isLoading ? <ListSkeleton rows={3} /> : null}
        {reminders.data?.map((reminder) => (
          <Card key={reminder.id}>
            <View style={styles.row}>
              <TradeTile of={[IDEAS.find((idea) => t(`reminders.idea.${idea.key}`) === reminder.title)?.trade, reminder.title]} />
              <View style={styles.fill}>
                <Text style={[typography.bodyStrong, { color: colors.text }]}>{reminder.title}</Text>
                {reminder.provider ? <Text style={[typography.small, { color: colors.textMuted }]}>{formatBusinessName(reminder.provider.businessName)}</Text> : null}
                <Text style={[typography.small, { color: colors.textMuted }]}>
                  {t('reminders.next', { date: date(reminder.nextAt, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) })}
                </Text>
              </View>
              <IconButton
                icon={<Trash2 size={18} />}
                label={`${t('reminders.delete')}: ${reminder.title}`}
                variant="ghost"
                disabled={remove.isPending}
                onPress={() => remove.mutate(reminder.id)}
              />
            </View>
            <EveryChips
              value={reminder.everyMonths}
              disabled={change.isPending}
              onChange={(months) => months !== reminder.everyMonths && change.mutate({ id: reminder.id, months })}
            />
            <Button label={t(reminder.provider ? 'again.button' : 'plans.seePeople')} size="sm" variant="secondary" onPress={() => open(reminder)} />
          </Card>
        ))}
        {reminders.data ? (
          <Card variant="muted">
            <View style={styles.row}>
              <BellRing size={20} color={colors.text} />
              <Text style={[typography.bodyStrong, { color: colors.text }]}>{t(reminders.data.length ? 'reminders.add' : 'reminders.none')}</Text>
            </View>
            <View style={styles.chips}>
              {ideas.map((idea) => <Chip key={idea.key} label={idea.title} icon={<Plus size={15} color={colors.text} />} onPress={() => start(idea.title, idea.every)} />)}
              <Chip label={t('plans.own')} icon={<Plus size={15} color={colors.text} />} onPress={() => start()} />
            </View>
          </Card>
        ) : null}
      </View>

      <BottomSheet
        visible={title !== null}
        title={t('reminders.add')}
        onClose={() => setTitle(null)}
        footer={<Button label={t('core.save')} disabled={!title?.trim()} loading={add.isPending} onPress={() => add.mutate(title!.trim())} fullWidth />}
      >
        <View style={styles.sheet}>
          <Input label={t('reminders.what')} value={title ?? ''} onChangeText={setTitle} placeholder={t('reminders.idea.tank')} maxLength={80} />
          <Text style={[typography.bodyStrong, { color: colors.text }]}>{t('reminders.often')}</Text>
          <EveryChips value={every} onChange={setEvery} />
        </View>
      </BottomSheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { paddingBottom: spacing.xxl },
  body: { padding: spacing.lg, gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  fill: { flex: 1, minWidth: 0, gap: 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  sheet: { gap: spacing.md },
});
