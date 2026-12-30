import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ArrowRight, CircleCheck, ShieldCheck } from '@/src/components/icons';
import { ProviderCard } from '@/src/components/domain/ProviderCard';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Chip } from '@/src/components/ui/Chip';
import { Input } from '@/src/components/ui/Input';
import { Notice } from '@/src/components/ui/Notice';
import { Press } from '@/src/components/ui/Press';
import { Text } from '@/src/components/ui/Typography';
import { useProviderSearch } from '@/src/hooks/queries';
import { useI18n, type TranslationKey } from '@/src/i18n';
import { promiseApi, type PromiseReason, type PromiseStatus } from '@/src/services/api/endpoints/promise';
import { toApiError } from '@/src/services/api/errors';
import { useTheme } from '@/src/theme/ThemeProvider';
import { radius, spacing, typography } from '@/src/theme/metrics';

/** For the home page. */
export function PromiseBand() {
  const { t } = useI18n();
  const { colors } = useTheme();
  const router = useRouter();
  return (
    <Press accessibilityRole="button" accessibilityLabel={`${t('promise.title')}. ${t('promise.band')}`} onPress={() => router.push('/promise')} style={[styles.band, { backgroundColor: colors.gold }]}>
      <ShieldCheck size={28} color={colors.onSun} />
      <View style={styles.words}>
        <Text style={[typography.h3, { color: colors.onSun }]}>{t('promise.title')}</Text>
        <Text style={[typography.body, { color: colors.onSun }]}>{t('promise.band')}</Text>
        <View style={styles.row}>
          <Text style={[typography.bodyStrong, styles.shrink, { color: colors.onSun }]}>{t('promise.how')}</Text>
          <ArrowRight size={18} color={colors.onSun} />
        </View>
      </View>
    </Press>
  );
}

const ANSWER: Record<PromiseStatus, TranslationKey> = {
  NEW: 'promise.newBody',
  WORKING: 'promise.workingBody',
  HELPED: 'promise.doneBody',
  CLOSED: 'promise.doneBody',
};

interface Job {
  bookingId: string;
  /** The answer changes when the job moves on. */
  status: string;
  providerId?: string;
  serviceId?: string | null;
  description?: string | null;
  place?: string | null;
}

/** On a booking, for its client: shows only while the promise can be used, or was used. */
export function BookingPromise({ job }: { job: Job }) {
  const { t } = useI18n();
  const { colors } = useTheme();
  const router = useRouter();
  const queryClient = useQueryClient();
  const queryKey = ['promise', job.bookingId, job.status];
  // Without an answer the page still has "Report a problem".
  const { data: state } = useQuery({ queryKey, queryFn: () => promiseApi.find(job.bookingId) });
  const [reason, setReason] = useState<PromiseReason | null>(null);
  const [note, setNote] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const send = useMutation({
    mutationFn: (chosen: PromiseReason) => promiseApi.ask(job.bookingId, { reason: chosen, note: note.trim() || undefined }),
    onSuccess: (answer) => queryClient.setQueryData(queryKey, answer),
    onError: (error) => setProblem(toApiError(error).message),
  });

  if (!state || (!state.claim && !state.reasons.length)) return null;
  const small = [typography.small, { color: colors.textSecondary }];

  if (state.claim) {
    const { status } = state.claim;
    return (
      <>
        <Card>
          <View style={styles.row} accessibilityLiveRegion="polite">
            <CircleCheck size={22} color={colors.text} />
            <Text style={[typography.h3, styles.fill, { color: colors.text }]}>{t(`promise.${status}`)}</Text>
          </View>
          <Text style={small}>{t(ANSWER[status])}</Text>
        </Card>
        {job.serviceId && (status === 'NEW' || status === 'WORKING') ? <OtherProviders job={job} serviceId={job.serviceId} /> : null}
      </>
    );
  }

  return (
    <Card>
      <View style={styles.row}>
        <ShieldCheck size={22} color={colors.text} />
        <Text accessibilityRole="header" style={[typography.h3, styles.fill, { color: colors.text }]}>{t('promise.title')}</Text>
      </View>
      <Text style={small}>{t('promise.help')}</Text>
      <Text style={[typography.bodyStrong, styles.question, { color: colors.text }]}>{t('promise.what')}</Text>
      <View style={styles.chips}>
        {state.reasons.map((item) => (
          <Chip
            key={item}
            onCard
            label={t(`promise.${item}`)}
            selected={reason === item}
            onPress={() => {
              setReason(item);
              setProblem(null);
            }}
          />
        ))}
      </View>
      {reason ? (
        <>
          <Input label={t('promise.more')} value={note} onChangeText={setNote} multiline numberOfLines={3} maxLength={1000} />
          {reason === 'CANCELLED' ? null : <Text style={small}>{t('promise.private')}</Text>}
        </>
      ) : null}
      {problem ? <Notice message={problem} tone="error" /> : null}
      <Button label={t('promise.ask')} loading={send.isPending} onPress={() => (reason ? send.mutate(reason) : setProblem(t('promise.choose')))} fullWidth />
      <Button label={t('promise.how')} variant="ghost" size="sm" onPress={() => router.push('/promise')} />
    </Card>
  );
}

/** People who do the same work, for a client who does not want to wait for us. */
function OtherProviders({ job, serviceId }: { job: Job; serviceId: string }) {
  const { t } = useI18n();
  const { colors } = useTheme();
  const router = useRouter();
  const found = useProviderSearch({ serviceId, limit: 4 });
  const others = (found.data?.items ?? []).filter((item) => item.id !== job.providerId).slice(0, 3);
  if (!others.length) return null;
  return (
    <View style={styles.others}>
      <Text accessibilityRole="header" style={[typography.h3, { color: colors.text }]}>{t('promise.others')}</Text>
      {others.map((provider) => (
        <View key={provider.id} style={styles.other}>
          <ProviderCard provider={provider} onPress={() => router.push({ pathname: '/provider/[id]', params: { id: provider.id } })} />
          <Button
            label={t('guide.ask')}
            accessibilityLabel={`${t('guide.ask')}: ${provider.businessName}`}
            variant="secondary"
            size="sm"
            onPress={() =>
              router.push({
                pathname: '/request/new',
                params: {
                  providerId: provider.id,
                  serviceId,
                  ...(job.description ? { description: job.description } : {}),
                  ...(job.place ? { locationLabel: job.place } : {}),
                },
              })
            }
          />
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  band: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md, padding: spacing.lg, borderRadius: radius.xl },
  words: { flex: 1, minWidth: 0, gap: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  shrink: { flexShrink: 1 },
  fill: { flex: 1, minWidth: 0 },
  question: { marginTop: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  others: { gap: spacing.md },
  other: { gap: spacing.sm },
});
