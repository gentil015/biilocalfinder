import { useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { ArrowLeft, Check, Send } from '@/src/components/icons';
import { ProviderTile } from '@/src/components/domain/ProviderTile';
import { ThingTile } from '@/src/components/domain/ThingTile';
import { PageHero } from '@/src/components/layout/PageHero';
import { Button } from '@/src/components/ui/Button';
import { SectionHeader } from '@/src/components/ui/Card';
import { IconButton } from '@/src/components/ui/IconButton';
import { Notice } from '@/src/components/ui/Notice';
import { Screen } from '@/src/components/ui/Screen';
import { ListSkeleton } from '@/src/components/ui/Skeleton';
import { ErrorState } from '@/src/components/ui/States';
import { usePlan, usePlanChange, usePlanWords } from '@/src/features/plans/use-plans';
import { useProviderSearch } from '@/src/hooks/queries';
import { useI18n } from '@/src/i18n';
import { plansApi, type Plan, type PlanItem } from '@/src/services/api/endpoints/plans';
import { layout, spacing } from '@/src/theme/metrics';

/** One thing to arrange: who can do it, or tick it off yourself. */
export default function PlanItemScreen() {
  const params = useLocalSearchParams<{ plan: string; item: string }>();
  const router = useRouter();
  const { t } = useI18n();
  const plan = usePlan(params.plan);
  const item = plan.data?.items.find(({ id }) => id === params.item);
  if (!plan.data || !item) {
    return (
      <Screen>
        <IconButton icon={<ArrowLeft size={20} />} label={t('core.back')} onPress={() => router.back()} />
        {plan.isLoading ? <ListSkeleton rows={3} /> : <ErrorState message={t('plans.gone')} onRetry={() => void plan.refetch()} />}
      </Screen>
    );
  }
  return <Item plan={plan.data} item={item} />;
}

function Item({ plan, item }: { plan: Plan; item: PlanItem }) {
  const router = useRouter();
  const { t } = useI18n();
  const words = usePlanWords();
  const { width } = useWindowDimensions();
  const tile = Math.floor((Math.min(width, layout.maxContentWidth) - spacing.lg * 2 - spacing.md) / 2);
  const name = words.thing(item);
  const { category } = item;
  const done = item.state === 'done';

  const tick = usePlanChange(plan.id, async () => {
    const changed = await plansApi.updateItem(item.id, { done: !done });
    router.back();
    return changed;
  });
  const remove = usePlanChange(plan.id, async () => {
    const changed = await plansApi.removeItem(item.id);
    router.back();
    return changed;
  });
  /** The details of the event are written in the request, so nobody types them again for each provider. */
  const ask = (providerId?: string) =>
    router.push({
      pathname: '/request/new',
      params: {
        prepared: '1',
        planItemId: item.id,
        ...(providerId ? { providerId } : { isPublic: 'true' }),
        ...(category?.service ? { serviceId: category.service.id } : {}),
        ...(plan.date ? { preferredDate: plan.date } : {}),
        ...(plan.place ? { locationLabel: plan.place } : {}),
        description: [
          [t(`plans.kind.${plan.kind}`), words.day(plan.date), plan.guests ? t('plans.guestsShort', { count: plan.guests }) : ''].filter(Boolean).join(', '),
          t('plans.needed', { thing: name }),
        ].join('. '),
      },
    });

  return (
    <Screen padded={false} contentStyle={styles.page}>
      <PageHero
        back
        leading={<ThingTile thing={item.key} size={76} />}
        title={name}
        subtitle={[t(`plans.kind.${plan.kind}`), words.day(plan.date)].filter(Boolean).join(' · ')}
      />
      <View style={styles.body}>
        {done ? <Notice message={t('plans.stateDone')} tone="success" /> : null}
        {category && !done ? (
          <>
            {category.service ? <Button label={t('plans.askAll')} icon={<Send size={18} />} onPress={() => ask()} fullWidth /> : null}
            <People categoryId={category.id} tile={tile} onAsk={ask} />
          </>
        ) : null}
        {item.key && !category && !done ? <Notice message={t('plans.nobodyBody')} /> : null}
        <View style={styles.actions}>
          <Button
            label={t(done ? 'plans.untick' : 'plans.tick')}
            icon={done ? undefined : <Check size={18} />}
            variant={category || done ? 'secondary' : 'primary'}
            loading={tick.isPending}
            onPress={() => tick.mutate(undefined)}
            fullWidth
          />
          <Button label={t('plans.remove')} variant="ghost" size="sm" loading={remove.isPending} onPress={() => remove.mutate(undefined)} />
        </View>
      </View>
    </Screen>
  );
}

function People({ categoryId, tile, onAsk }: { categoryId: string; tile: number; onAsk: (providerId: string) => void }) {
  const router = useRouter();
  const { t } = useI18n();
  const people = useProviderSearch({ categoryId, sort: 'recommended', limit: 20 });
  if (people.isError) return <ErrorState message={t('core.loadError')} onRetry={() => void people.refetch()} />;
  if (!people.data) return <ListSkeleton rows={2} />;
  if (!people.data.items.length) return null;
  return (
    <View>
      <SectionHeader title={t('plans.people', { count: people.data.items.length })} />
      <View style={styles.grid}>
        {people.data.items.map((provider) => (
          <View key={provider.id} style={[styles.person, { width: tile }]}>
            <ProviderTile provider={provider} width={tile} onPress={() => router.push({ pathname: '/provider/[id]', params: { id: provider.id } })} />
            <Button label={t('core.askPrice')} size="sm" variant="secondary" onPress={() => onAsk(provider.id)} />
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { paddingBottom: spacing.xxl },
  body: { padding: spacing.lg, gap: spacing.xl },
  grid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.md, rowGap: spacing.xl },
  person: { justifyContent: 'space-between', gap: spacing.md },
  actions: { gap: spacing.sm },
});
