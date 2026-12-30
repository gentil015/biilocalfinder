import { useQuery } from '@tanstack/react-query';
import { useRouter, type Href } from 'expo-router';
import { RefreshControl, StyleSheet, View } from 'react-native';
import { Check, ChevronRight, Circle, TrendingUp } from '@/src/components/icons';
import { AppScreenHeader } from '@/src/components/ui/AppScreenHeader';
import { Card, SectionHeader } from '@/src/components/ui/Card';
import { Fold } from '@/src/components/ui/Fold';
import { MenuRow } from '@/src/components/ui/MenuRow';
import { Notice } from '@/src/components/ui/Notice';
import { Screen } from '@/src/components/ui/Screen';
import { ListSkeleton } from '@/src/components/ui/Skeleton';
import { ErrorState } from '@/src/components/ui/States';
import { Text } from '@/src/components/ui/Typography';
import { useI18n, type TranslationKey } from '@/src/i18n';
import { parityProviderApi } from '@/src/services/api/endpoints/parity-provider';
import { toApiError } from '@/src/services/api/errors';
import { useTheme } from '@/src/theme/ThemeProvider';
import { spacing, typography } from '@/src/theme/metrics';

const ROUTES: Record<string, Href> = {
  DESCRIPTION: '/provider/profile',
  LOCATION: '/location',
  SERVICES: '/provider/services',
  PORTFOLIO: '/provider/portfolio',
  AVAILABILITY: '/availability',
  PRICING: '/provider/services',
  ADD_PORTFOLIO: '/provider/portfolio',
  ADD_SERVICES: '/provider/services',
  SET_AVAILABILITY: '/availability',
  GET_VERIFIED: '/verification',
  IMPROVE_CONVERSION: '/provider/portfolio',
};

/** Our own short words; the server's are long and only in English. */
const TIPS: Record<string, TranslationKey> = {
  DESCRIPTION: 'tip.DESCRIPTION',
  LOCATION: 'tip.LOCATION',
  SERVICES: 'tip.SERVICES',
  ADD_SERVICES: 'tip.SERVICES',
  PORTFOLIO: 'tip.PORTFOLIO',
  ADD_PORTFOLIO: 'tip.PORTFOLIO',
  IMPROVE_CONVERSION: 'tip.PORTFOLIO',
  AVAILABILITY: 'tip.AVAILABILITY',
  SET_AVAILABILITY: 'tip.AVAILABILITY',
  PRICING: 'tip.PRICING',
  GET_VERIFIED: 'core.getVerified',
};

/** What still to finish, most useful first. Finished steps are folded away. */
export default function GetMoreClientsScreen() {
  const { t, workName } = useI18n();
  const router = useRouter();
  const { colors } = useTheme();
  const insights = useQuery({ queryKey: ['provider', 'parity', 'insights'], queryFn: () => parityProviderApi.insights() });
  const checklist = insights.data?.profileStrength.checklist ?? [];
  const missing = checklist.filter((item) => !item.checked);
  const done = checklist.filter((item) => item.checked);
  // An idea that opens the same page as an unfinished step says the same thing twice.
  const covered = new Set(missing.map((item) => ROUTES[item.id]));
  const ideas = (insights.data?.recommendedActions ?? []).filter((item) => !covered.has(ROUTES[item.action]));
  const wanted = insights.data?.opportunities ?? [];
  const tip = (id: string, label: string) => (TIPS[id] ? t(TIPS[id]) : label);
  const small = [typography.small, { color: colors.textSecondary }];

  return (
    <Screen
      contentStyle={styles.page}
      refreshControl={
        <RefreshControl refreshing={insights.isRefetching} onRefresh={() => void insights.refetch()} tintColor={colors.primary} />
      }
    >
      <AppScreenHeader title={t('core.moreClients')} subtitle={missing.length ? t('core.moreClientsHint') : undefined} />
      {insights.isError ? (
        <ErrorState message={toApiError(insights.error).message} onRetry={() => void insights.refetch()} />
      ) : null}
      {insights.isPending ? <ListSkeleton rows={3} /> : null}

      {missing.length ? (
        <Card style={styles.menu}>
          {missing.map((item) => (
            <MenuRow
              key={item.id}
              icon={<Circle size={18} color={colors.textMuted} />}
              label={tip(item.id, item.label)}
              onPress={() => router.push(ROUTES[item.id] ?? '/provider/profile')}
            />
          ))}
        </Card>
      ) : checklist.length ? (
        <Notice message={t('core.profileComplete')} tone="success" />
      ) : null}

      {ideas.length ? (
        <View>
          <SectionHeader title={t('core.ideas')} />
          <Card style={styles.menu}>
            {ideas.map((item) => (
              <MenuRow
                key={item.action}
                icon={<ChevronRight size={18} color={colors.primaryDark} />}
                label={tip(item.action, item.label)}
                onPress={() => router.push(ROUTES[item.action] ?? '/provider/profile')}
              />
            ))}
          </Card>
        </View>
      ) : null}

      {wanted.length ? (
        <View>
          <SectionHeader title={t('core.peopleLookFor')} />
          <Card>
            {wanted.map((item) => (
              <View key={item.serviceId} style={styles.row}>
                <TrendingUp size={18} color={colors.primaryDark} />
                <View style={styles.fill}>
                  <Text style={[typography.bodyStrong, { color: colors.text }]}>{workName(item.serviceName)}</Text>
                  <Text style={small}>± {item.approximateInterestedUsers} {t('core.peopleInterested')}</Text>
                </View>
              </View>
            ))}
          </Card>
        </View>
      ) : null}

      {done.length ? (
        <Card>
          <Fold title={`${t('core.done')} (${done.length})`}>
            {done.map((item) => (
              <View key={item.id} style={styles.row}>
                <Check size={18} color={colors.success} />
                <Text style={small}>{tip(item.id, item.label)}</Text>
              </View>
            ))}
          </Fold>
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { gap: spacing.lg, paddingBottom: spacing.xxxl },
  menu: { gap: 0, paddingVertical: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  fill: { flex: 1 },
});
