import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { ArrowLeft, Check, ChevronRight, Pencil, Plus } from '@/src/components/icons';
import { ThingTile } from '@/src/components/domain/ThingTile';
import { Progress } from '@/src/components/domain/PlanProgress';
import { PageHero } from '@/src/components/layout/PageHero';
import { BottomSheet } from '@/src/components/ui/BottomSheet';
import { Button } from '@/src/components/ui/Button';
import { Card, SectionHeader } from '@/src/components/ui/Card';
import { Chip } from '@/src/components/ui/Chip';
import { ConfirmDialog } from '@/src/components/ui/ConfirmDialog';
import { IconButton } from '@/src/components/ui/IconButton';
import { Input } from '@/src/components/ui/Input';
import { Screen } from '@/src/components/ui/Screen';
import { ProfileSkeleton } from '@/src/components/ui/Skeleton';
import { ErrorState } from '@/src/components/ui/States';
import { Text } from '@/src/components/ui/Typography';
import { useToast } from '@/src/components/ui/Toast';
import { daysLeft, PLANS, usePlan, usePlanChange, usePlanWords } from '@/src/features/plans/use-plans';
import { useI18n } from '@/src/i18n';
import { plansApi, type PlanItem, type Thing } from '@/src/services/api/endpoints/plans';
import { toApiError } from '@/src/services/api/errors';
import { useTheme } from '@/src/theme/ThemeProvider';
import { borderWidth, spacing, typography } from '@/src/theme/metrics';

const READY = ['booked', 'done'];

/** One event: what is arranged, what is left, and what it costs so far. */
export default function PlanScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { colors } = useTheme();
  const { t } = useI18n();
  const words = usePlanWords();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const plan = usePlan(id);
  const [adding, setAdding] = useState(false);
  const [own, setOwn] = useState('');
  const [deleting, setDeleting] = useState(false);

  const add = usePlanChange(id, async (item: { key: Thing } | { name: string }) => {
    const changed = await plansApi.addItem(id, item);
    setAdding(false);
    setOwn('');
    return changed;
  });
  const remove = useMutation({
    mutationFn: () => plansApi.remove(id),
    onSuccess: () => {
      router.back();
      queryClient.removeQueries({ queryKey: [...PLANS, 'one', id] });
      return queryClient.invalidateQueries({ queryKey: [...PLANS, 'list'] });
    },
    onError: (error) => showToast(toApiError(error).message, 'error'),
  });

  if (!plan.data) {
    return (
      <Screen>
        <IconButton icon={<ArrowLeft size={20} />} label={t('core.back')} onPress={() => router.back()} />
        {plan.isLoading ? <ProfileSkeleton /> : <ErrorState message={t('plans.gone')} onRetry={() => void plan.refetch()} />}
      </Screen>
    );
  }
  const { items, more, agreed, kind, date } = plan.data;
  const ready = items.filter((item) => READY.includes(item.state));
  // First what the app can help with; the rest the client arranges alone.
  const helps = (item: PlanItem) => Number(Boolean(item.category || item.requestId));
  const todo = items.filter((item) => !ready.includes(item)).sort((a, b) => helps(b) - helps(a));
  const left = daysLeft(date);
  const open = (item: PlanItem) => {
    if (item.bookingId && item.state === 'booked') router.push({ pathname: '/booking/[id]', params: { id: item.bookingId } });
    else if (item.requestId && (item.state === 'asked' || item.state === 'prices')) router.push({ pathname: '/request/[id]', params: { id: item.requestId } });
    else router.push({ pathname: '/plan/item', params: { plan: id, item: item.id } });
  };

  return (
    <Screen
      padded={false}
      contentStyle={styles.page}
      refreshControl={<RefreshControl refreshing={plan.isRefetching} onRefresh={() => void plan.refetch()} tintColor={colors.text} />}
    >
      <PageHero
        back
        title={t(`plans.kind.${kind}`)}
        subtitle={words.facts(plan.data)}
        action={<IconButton icon={<Pencil size={19} />} label={t('plans.change')} onPress={() => router.push({ pathname: '/plan/new', params: { id } })} />}
      />
      <View style={styles.body}>
        <Card>
          <Progress ready={ready.length} total={items.length} />
          {left === null ? null : <Line label={t('plans.daysLeft')} value={String(left)} />}
          {agreed.length ? <Line label={t('plans.agreed')} value={words.agreed(plan.data)} /> : null}
        </Card>

        <Things title={t('plans.todo')} items={todo} onOpen={open} />
        <Button label={t('plans.addThing')} icon={<Plus size={18} />} variant="secondary" onPress={() => setAdding(true)} fullWidth />
        <Things title={t('plans.done')} items={ready} onOpen={open} />

        <Button label={t('plans.delete')} variant="ghost" size="sm" onPress={() => setDeleting(true)} />
      </View>

      <BottomSheet visible={adding} title={t('plans.addThing')} onClose={() => setAdding(false)}>
        <View style={styles.sheet}>
          <View style={styles.chips}>
            {more.map((key) => <Chip key={key} label={t(`plans.thing.${key}`)} disabled={add.isPending} onPress={() => add.mutate({ key })} />)}
          </View>
          <Input label={t('plans.own')} value={own} onChangeText={setOwn} maxLength={60} />
          <Button label={t('core.save')} disabled={!own.trim()} loading={add.isPending} onPress={() => add.mutate({ name: own.trim() })} fullWidth />
        </View>
      </BottomSheet>
      <ConfirmDialog
        visible={deleting}
        title={t('plans.delete')}
        message={t('plans.deleteBody')}
        confirmLabel={t('core.delete')}
        cancelLabel={t('core.back')}
        destructive
        loading={remove.isPending}
        onConfirm={() => remove.mutate()}
        onCancel={() => setDeleting(false)}
      />
    </Screen>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.line}>
      <Text style={[typography.small, { color: colors.textSecondary }]}>{label}</Text>
      <Text style={[typography.bodyStrong, { color: colors.text }]}>{value}</Text>
    </View>
  );
}

function Things({ title, items, onOpen }: { title: string; items: PlanItem[]; onOpen: (item: PlanItem) => void }) {
  const { colors } = useTheme();
  const words = usePlanWords();
  if (!items.length) return null;
  return (
    <View>
      <SectionHeader title={title} />
      <Card style={styles.list}>
        {items.map((item, index) => {
          const name = words.thing(item);
          const state = words.state(item);
          return (
            <Pressable
              key={item.id}
              accessibilityRole="button"
              accessibilityLabel={[name, state].filter(Boolean).join('. ')}
              onPress={() => onOpen(item)}
              style={({ pressed }) => [
                styles.thing,
                index > 0 && { borderTopColor: colors.border, borderTopWidth: borderWidth.thin },
                item.state === 'prices' && { backgroundColor: colors.goldSoft },
                pressed && { backgroundColor: colors.surfaceAlt },
              ]}
            >
              <ThingTile thing={item.key} />
              <View style={styles.fill}>
                <Text style={[typography.bodyStrong, { color: colors.text }]}>{name}</Text>
                {state ? <Text style={[typography.small, { color: colors.textMuted }]}>{state}</Text> : null}
              </View>
              {READY.includes(item.state) ? <Check size={22} color={colors.success} /> : <ChevronRight size={18} color={colors.textMuted} />}
            </Pressable>
          );
        })}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { paddingBottom: spacing.xxl },
  body: { padding: spacing.lg, gap: spacing.xl },
  sheet: { gap: spacing.lg },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  line: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  list: { padding: 0, gap: 0, overflow: 'hidden' },
  thing: { minHeight: 80, flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
  fill: { flex: 1, minWidth: 0, gap: 2 },
});
