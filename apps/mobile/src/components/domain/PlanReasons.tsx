import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';
import {
  Briefcase, Building2, CalendarDays, ClipboardList, Download, FileText, Image, Search, Send, Tag, TrendingUp, UserPlus, UserRound, Users, Video, Wallet, Wrench,
} from '@/src/components/icons';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Text } from '@/src/components/ui/Typography';
import { queryKeys, useSubscriptionUsage } from '@/src/hooks/queries';
import { useI18n } from '@/src/i18n';
import { subscriptionsApi } from '@/src/services/api/endpoints/subscriptions';
import { useTheme } from '@/src/theme/ThemeProvider';
import { radius, spacing, typography } from '@/src/theme/metrics';
import { reasonsFor, type Reason } from '@/src/utils/plan-reasons';

const ICONS: Record<string, typeof Search> = {
  search: Search,
  max_team_members: Users,
  branches: Building2,
  max_managed_providers: UserPlus,
  jobs_passed_per_month: Send,
  team_calendar: CalendarDays,
  customers: UserRound,
  monthly_report: ClipboardList,
  commissions: Wallet,
  branded_documents: Briefcase,
  performance: TrendingUp,
  report_export: Download,
  saved_offers: Tag,
  max_active_services: Wrench,
  max_portfolio_images: Image,
  max_portfolio_videos: Video,
};

/** Plans are stored in capitals ("STANDARD"). */
export const planName = (name?: string) => (name ? name.charAt(0) + name.slice(1).toLowerCase() : 'Free');

export function ReasonList({ reasons }: { reasons: Reason[] }) {
  const { t } = useI18n();
  const { colors } = useTheme();
  return (
    <View style={styles.list}>
      {reasons.map((reason) => {
        const Icon = ICONS[reason.key] ?? FileText;
        return (
          <View key={reason.key} style={styles.row}>
            <View style={[styles.icon, { backgroundColor: colors.primarySoft }]}>
              <Icon size={18} color={colors.primaryDark} />
            </View>
            <View style={styles.fill}>
              <Text style={[typography.bodyStrong, { color: colors.text }]}>{t(reason.title)}</Text>
              <Text style={[typography.small, { color: colors.textSecondary }]}>{t(reason.body, { count: reason.count ?? '' })}</Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

/** The plans of this kind of provider, cheapest first. */
export function usePlans(kind?: string, enabled = true) {
  return useQuery({
    queryKey: [...queryKeys.subscriptions, 'plans', kind],
    // Only this kind of business's plans: the API refuses any other.
    queryFn: () => subscriptionsApi.plans(kind),
    select: (plans) => [...plans].sort((a, b) => Number(a.price) - Number(b.price)),
    enabled,
  });
}

/** Home of a provider on the Free plan: three reasons for the next plan. Quiet when it cannot load. */
export function PlanNudge() {
  const router = useRouter();
  const { t } = useI18n();
  const { colors } = useTheme();
  const current = useSubscriptionUsage().data?.plan;
  const onFree = current !== undefined && Number(current.price) === 0;
  const plans = usePlans(current?.workspaceType, onFree).data;
  const own = plans?.find((plan) => plan.id === current?.id);
  const next = plans?.find((plan) => Number(plan.price) > 0);
  const reasons = onFree && own && next ? reasonsFor(next, own).slice(0, 3) : [];
  if (!next || reasons.length === 0) return null;
  return (
    <Card style={styles.card}>
      <Text accessibilityRole="header" style={[typography.h3, { color: colors.text }]}>{t('plan.nudge', { plan: planName(next.name) })}</Text>
      <ReasonList reasons={reasons} />
      <Button label={t('plan.see')} variant="secondary" onPress={() => router.push('/provider/subscription')} />
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.lg },
  list: { gap: spacing.md },
  row: { flexDirection: 'row', gap: spacing.md },
  icon: { width: 36, height: 36, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  fill: { flex: 1, minWidth: 0 },
});
