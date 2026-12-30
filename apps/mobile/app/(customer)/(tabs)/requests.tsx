import { useRouter } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, StyleSheet, View } from 'react-native';
import { ClipboardList, Plus } from '@/src/components/icons';
import { GuestPrompt } from '@/src/components/domain/GuestPrompt';
import { HowItWorks } from '@/src/components/domain/HowItWorks';
import { JobCard } from '@/src/components/domain/JobCard';
import { RegularList } from '@/src/components/domain/RegularBooking';
import { PageHero } from '@/src/components/layout/PageHero';
import { Button } from '@/src/components/ui/Button';
import { SectionHeader } from '@/src/components/ui/Card';
import { Screen } from '@/src/components/ui/Screen';
import { ListSkeleton } from '@/src/components/ui/Skeleton';
import { EmptyState, ErrorState } from '@/src/components/ui/States';
import { jobHref, useClientJobs } from '@/src/features/jobs/use-client-jobs';
import { useI18n } from '@/src/i18n';
import { useAuthStore } from '@/src/stores/auth.store';
import { useTheme } from '@/src/theme/ThemeProvider';
import { spacing } from '@/src/theme/metrics';

const GROUPS = [
  ['turn', 'core.groupTurn'],
  ['booked', 'core.groupBooked'],
  ['waiting', 'core.groupWaiting'],
  ['past', 'core.groupPast'],
] as const;
const FIRST_PAST = 3;

/** One list, sorted by what the client has to do. */
export default function MyJobsScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { t } = useI18n();
  const jobs = useClientJobs();
  const [allPast, setAllPast] = useState(false);
  const guest = useAuthStore((state) => state.status === 'anonymous');
  const empty = GROUPS.every(([group]) => jobs.groups[group].length === 0);

  return (
    <Screen
      padded={false}
      refreshControl={<RefreshControl refreshing={jobs.isRefetching} onRefresh={() => void jobs.refetch()} tintColor={colors.text} />}
      contentStyle={styles.page}
    >
      <PageHero
        title={t('core.myJobs')}
        action={<Button label={t('core.newJob')} icon={<Plus size={18} />} size="sm" onPress={() => router.push('/request/new')} />}
      />
      <View style={styles.body}>
        {guest ? (
          <>
            <GuestPrompt icon={<ClipboardList size={32} color={colors.text} />} title={t('core.guestJobs')} body={t('core.guestJobsBody')} redirect="/requests" />
            <HowItWorks />
          </>
        ) : jobs.isError ? (
          <ErrorState message={t('core.loadError')} onRetry={() => void jobs.refetch()} />
        ) : jobs.isLoading ? (
          <ListSkeleton rows={4} />
        ) : empty ? (
          <>
            <EmptyState title={t('core.noJobs')} message={t('core.noJobsBody')} actionLabel={t('core.postJob')} onAction={() => router.push('/request/new')} />
            <HowItWorks />
          </>
        ) : (
          <>
          <RegularList side="CLIENT" />
          {GROUPS.map(([group, label]) => {
            const items = jobs.groups[group];
            if (!items.length) return null;
            const shown = group === 'past' && !allPast ? items.slice(0, FIRST_PAST) : items;
            return (
              <View key={group} style={styles.group}>
                <SectionHeader title={t(label)} />
                {shown.map((job) => (
                  <JobCard key={job.request.id} job={job} onPress={() => router.push(jobHref(job))} />
                ))}
                {shown.length < items.length ? (
                  <Button label={`${t('core.showAll')} (${items.length})`} variant="ghost" onPress={() => setAllPast(true)} />
                ) : null}
              </View>
            );
          })}
          </>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { paddingBottom: spacing.xl },
  body: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg, gap: spacing.xl },
  group: { gap: spacing.sm },
});
