import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { PageHero } from '@/src/components/layout/PageHero';
import { Button } from '@/src/components/ui/Button';
import { Chip } from '@/src/components/ui/Chip';
import { FieldLabel } from '@/src/components/ui/FieldLabel';
import { Input } from '@/src/components/ui/Input';
import { Notice } from '@/src/components/ui/Notice';
import { Screen } from '@/src/components/ui/Screen';
import { ListSkeleton } from '@/src/components/ui/Skeleton';
import { PLANS, usePlan } from '@/src/features/plans/use-plans';
import { useI18n } from '@/src/i18n';
import { EVENT_KINDS, plansApi, type EventKind, type Plan } from '@/src/services/api/endpoints/plans';
import { toApiError } from '@/src/services/api/errors';
import { useAppStore } from '@/src/stores/app.store';
import { useAuthStore } from '@/src/stores/auth.store';
import { spacing } from '@/src/theme/metrics';
import { dayInput, dayToIso } from '@/src/utils/day-input';

/** Four short questions. With an id it changes an event that exists. */
export default function PlanFormScreen() {
  const { id = '' } = useLocalSearchParams<{ id?: string }>();
  const status = useAuthStore((state) => state.status);
  const plan = usePlan(id);
  if (status === 'anonymous') return <Redirect href={{ pathname: '/login', params: { redirect: '/plan/new' } }} />;
  if (id && !plan.data) return <Screen><ListSkeleton rows={3} /></Screen>;
  return <PlanForm plan={plan.data} />;
}

function PlanForm({ plan }: { plan?: Plan }) {
  const { t } = useI18n();
  const router = useRouter();
  const queryClient = useQueryClient();
  const here = useAppStore((state) => state.selectedLocation?.label);
  const [kind, setKind] = useState<EventKind>(plan?.kind ?? 'WEDDING');
  const [day, setDay] = useState(plan?.date ? plan.date.split('-').reverse().join('/') : '');
  const [guests, setGuests] = useState(plan?.guests ? String(plan.guests) : '');
  const [place, setPlace] = useState(plan ? plan.place ?? '' : here ?? '');
  const [wrongDay, setWrongDay] = useState(false);

  const save = useMutation({
    mutationFn: () => {
      const details = { date: day ? dayToIso(day) : null, guests: Number(guests) || null, place: place.trim() || null };
      return plan ? plansApi.update(plan.id, details) : plansApi.create({ kind, ...details });
    },
    onSuccess: async (saved) => {
      await queryClient.invalidateQueries({ queryKey: PLANS });
      if (plan) router.back();
      else router.replace({ pathname: '/plan/[id]', params: { id: saved.id } });
    },
  });
  const submit = () => {
    const wrong = Boolean(day) && !dayToIso(day);
    setWrongDay(wrong);
    if (!wrong) save.mutate();
  };

  return (
    <Screen padded={false} contentStyle={styles.page}>
      <PageHero back title={t(plan ? 'plans.change' : 'plans.start')} subtitle={plan ? t(`plans.kind.${plan.kind}`) : undefined} />
      <View style={styles.body}>
        {plan ? null : (
          <View style={styles.field}>
            <FieldLabel label={t('plans.what')} />
            <View style={styles.chips}>
              {EVENT_KINDS.map((value) => <Chip key={value} label={t(`plans.kind.${value}`)} selected={kind === value} onPress={() => setKind(value)} />)}
            </View>
          </View>
        )}
        <Input
          label={t('plans.date')}
          value={day}
          onChangeText={(text) => {
            setDay(dayInput(text));
            setWrongDay(false);
          }}
          placeholder="20/03/2027"
          keyboardType="number-pad"
          maxLength={10}
          hint={t('plans.dateHint')}
          error={wrongDay ? t('plans.dateWrong') : undefined}
        />
        <Input label={t('plans.guests')} value={guests} onChangeText={(text) => setGuests(text.replace(/\D/g, ''))} placeholder="150" keyboardType="number-pad" maxLength={5} />
        <Input label={t('plans.where')} value={place} onChangeText={setPlace} placeholder={t('core.whereExample')} maxLength={120} />
        {save.isError ? <Notice message={toApiError(save.error).message} tone="error" /> : null}
        <Button label={t(plan ? 'core.save' : 'plans.make')} loading={save.isPending} onPress={submit} fullWidth />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { paddingBottom: spacing.xxl },
  body: { padding: spacing.lg, gap: spacing.lg },
  field: { gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
