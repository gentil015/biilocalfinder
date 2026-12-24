import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { RoleGuardLoading } from '@/src/components/layout/RoleGuardLoading';
import { AppScreenHeader } from '@/src/components/ui/AppScreenHeader';
import { Button } from '@/src/components/ui/Button';
import { SectionHeader } from '@/src/components/ui/Card';
import { Chip } from '@/src/components/ui/Chip';
import { Input } from '@/src/components/ui/Input';
import { Notice } from '@/src/components/ui/Notice';
import { Screen } from '@/src/components/ui/Screen';
import { ListSkeleton } from '@/src/components/ui/Skeleton';
import { ErrorState } from '@/src/components/ui/States';
import { Text } from '@/src/components/ui/Typography';
import { queryKeys } from '@/src/hooks/queries';
import { useRoleGuard } from '@/src/hooks/useRoleGuard';
import { useI18n } from '@/src/i18n';
import { DISPUTE_CATEGORIES, parityCustomerApi, type DisputeCategory } from '@/src/services/api/endpoints/parity-customer';
import { requestsApi } from '@/src/services/api/endpoints/requests';
import { toApiError } from '@/src/services/api/errors';
import { useTheme } from '@/src/theme/ThemeProvider';
import { spacing, typography } from '@/src/theme/metrics';
import { PROBLEM_LABEL, splitProblem } from '@/src/utils/dispute';
import { formatServiceTitle } from '@/src/utils/format';

const MIN_WORDS = 5;

/** Which job, what kind of problem, what happened. Photos are added on the next page. */
export default function NewProblemScreen() {
  const { t } = useI18n();
  const { ready } = useRoleGuard(['CLIENT', 'PROVIDER']);
  const params = useLocalSearchParams<{ bookingId?: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors } = useTheme();
  const [bookingId, setBookingId] = useState(params.bookingId ?? '');
  const [category, setCategory] = useState<DisputeCategory | null>(null);
  const [text, setText] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const bookings = useQuery({ queryKey: queryKeys.bookings(false), queryFn: () => requestsApi.myBookings() });

  const send = useMutation({
    mutationFn: () => parityCustomerApi.createDispute({ bookingId, category: category ?? 'OTHER', ...splitProblem(text) }),
    onSuccess: async (created) => {
      await queryClient.invalidateQueries({ queryKey: ['disputes'] });
      router.replace({ pathname: '/disputes/[id]', params: { id: created.id } });
    },
    onError: (error) => setProblem(toApiError(error).message),
  });

  const submit = () => {
    if (!bookingId) return setProblem(t('core.chooseJobFirst'));
    if (text.trim().length < MIN_WORDS) return setProblem(t('core.tellMore'));
    setProblem(null);
    send.mutate();
  };

  if (!ready) return <RoleGuardLoading />;
  const jobs = bookings.data ?? [];

  return (
    <Screen contentStyle={styles.page}>
      <AppScreenHeader title={t('core.reportProblem')} subtitle={t('core.whoCanRead')} />
      <View>
        <SectionHeader title={t('core.whichJob')} />
        {bookings.isError ? (
          <ErrorState message={t('core.loadError')} onRetry={() => void bookings.refetch()} />
        ) : bookings.isPending ? (
          <ListSkeleton rows={1} />
        ) : jobs.length === 0 ? (
          <Text style={[typography.body, { color: colors.textSecondary }]}>{t('core.noJobsYet')}</Text>
        ) : (
          <View style={styles.chips}>
            {jobs.map((job) => (
              <Chip
                key={job.id}
                label={formatServiceTitle(job.request?.title ?? t('booking.fallbackTitle'))}
                selected={bookingId === job.id}
                onPress={() => setBookingId(job.id)}
              />
            ))}
          </View>
        )}
      </View>
      <View>
        <SectionHeader title={t('core.whatProblem')} />
        <View style={styles.chips}>
          {DISPUTE_CATEGORIES.map((option) => (
            <Chip key={option} label={t(PROBLEM_LABEL[option])} selected={category === option} onPress={() => setCategory(option)} />
          ))}
        </View>
      </View>
      <Input label={t('core.tellUs')} value={text} onChangeText={setText} multiline numberOfLines={5} maxLength={2000} />
      {problem ? <Notice message={problem} tone="error" /> : null}
      <Button label={t('core.sendToUs')} loading={send.isPending} onPress={submit} fullWidth />
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { gap: spacing.xl, paddingBottom: spacing.xxxl },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
