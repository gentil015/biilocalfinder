import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AppState, Linking, RefreshControl, StyleSheet, View } from 'react-native';
import { ArrowLeft, Check } from '@/src/components/icons';
import { Button } from '@/src/components/ui/Button';
import { Card, SectionHeader } from '@/src/components/ui/Card';
import { IconButton } from '@/src/components/ui/IconButton';
import { Notice } from '@/src/components/ui/Notice';
import { Screen } from '@/src/components/ui/Screen';
import { ListSkeleton } from '@/src/components/ui/Skeleton';
import { ErrorState } from '@/src/components/ui/States';
import { Text } from '@/src/components/ui/Typography';
import { SUPPORT_EMAIL } from '@/src/constants/config';
import { queryKeys, useMySubscription, useSubscriptionPayments, useSubscriptionUsage } from '@/src/hooks/queries';
import { useI18n, type TranslationKey } from '@/src/i18n';
import { subscriptionsApi } from '@/src/services/api/endpoints/subscriptions';
import { toApiError } from '@/src/services/api/errors';
import { useTheme } from '@/src/theme/ThemeProvider';
import { borderWidth, spacing, typography } from '@/src/theme/metrics';
import { formatMoney, humanize } from '@/src/utils/format';

const FEATURE: Record<string, TranslationKey> = {
  max_active_services: 'core.wordServices',
  max_portfolio_images: 'core.wordPhotos',
  max_portfolio_videos: 'core.wordVideos',
};

/** Plans are stored in capitals ("STANDARD"). */
const planName = (name?: string) => (name ? name.charAt(0) + name.slice(1).toLowerCase() : 'Free');

export default function PlanScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { t, date } = useI18n();
  const { colors } = useTheme();
  const subscription = useMySubscription();
  const usage = useSubscriptionUsage();
  const payments = useSubscriptionPayments();
  const kind = usage.data?.plan.workspaceType;
  const plans = useQuery({
    queryKey: [...queryKeys.subscriptions, 'plans', kind],
    // Only this kind of business's plans: the API refuses any other.
    queryFn: () => subscriptionsApi.plans(kind),
    enabled: usage.isSuccess,
  });
  const online = useQuery({ queryKey: ['payments', 'availability'], queryFn: subscriptionsApi.paymentAvailability });
  const [opened, setOpened] = useState(false);

  const all = [subscription, usage, payments, plans, online];
  const pay = useMutation({
    mutationFn: async (planId: string) => {
      const { checkoutUrl, transactionId } = await subscriptionsApi.initializePayment(planId);
      startedPayment.current = transactionId;
      await Linking.openURL(checkoutUrl);
    },
    onSuccess: async () => {
      setOpened(true);
      await queryClient.invalidateQueries({ queryKey: queryKeys.subscriptionPayments });
    },
  });

  // Asking for the status is what makes the server confirm it with the payment company.
  const check = useMutation({
    mutationFn: (paymentId: string) => subscriptionsApi.paymentStatus(paymentId),
    onSuccess: async (payment) => {
      if (payment.paymentStatus !== 'PENDING') setOpened(false);
      await queryClient.invalidateQueries({ queryKey: queryKeys.subscriptions });
    },
  });
  const startedPayment = useRef<string | null>(null);
  const checkPayment = check.mutate;
  useEffect(() => {
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'active' && startedPayment.current) checkPayment(startedPayment.current);
    });
    return () => listener.remove();
  }, [checkPayment]);

  const back = <IconButton icon={<ArrowLeft size={20} color={colors.text} />} label={t('core.back')} variant="ghost" onPress={() => router.back()} />;
  const refresh = () => void Promise.all(all.map((query) => query.refetch()));

  if (subscription.isError || usage.isError || plans.isError) {
    return <Screen>{back}<ErrorState message={t('core.loadError')} onRetry={refresh} /></Screen>;
  }
  if (!usage.data || !plans.data) return <Screen>{back}<ListSkeleton rows={3} /></Screen>;

  const current = subscription.data?.plan ?? usage.data.plan;
  const endDate = subscription.data?.endDate;
  const limit = usage.data.maxActiveServices;
  // Older servers cannot say; let checkout itself report a problem then.
  const canPay = online.data?.enabled !== false;
  const small = [typography.small, { color: colors.textSecondary }];

  return (
    <Screen
      contentStyle={styles.page}
      refreshControl={<RefreshControl refreshing={all.some((query) => query.isRefetching)} onRefresh={refresh} tintColor={colors.primary} />}
    >
      {back}
      <View style={styles.tight}>
        <Text accessibilityRole="header" style={[typography.h1, { color: colors.text }]}>{t('core.planBilling')}</Text>
        <Text style={small}>{t('core.planHint')}</Text>
      </View>

      <Card variant="muted">
        <Text style={[typography.h3, { color: colors.text }]}>{t('core.yourPlan')}: {planName(current.name)}</Text>
        <Text style={small}>
          {limit == null ? usage.data.publishedServices : `${usage.data.publishedServices} / ${limit}`} {t('core.servicesUsed')}
        </Text>
        {Number(current.price) > 0 && endDate ? (
          <Text style={small}>{t('core.paidUntil')} {date(endDate, { dateStyle: 'medium' })}. {t('core.afterPaid')}</Text>
        ) : null}
      </Card>

      {pay.isError ? <Notice message={toApiError(pay.error).message} tone="error" /> : null}
      {check.isError ? <Notice message={toApiError(check.error).message} tone="error" /> : null}
      {opened ? <Notice message={t('core.paymentOpen')} tone="info" /> : null}
      {!canPay ? (
        <Card>
          <Text style={small}>{t('core.noOnlinePay')}</Text>
          <Button label={SUPPORT_EMAIL} variant="secondary" size="sm" onPress={() => void Linking.openURL(`mailto:${SUPPORT_EMAIL}`)} />
        </Card>
      ) : null}

      {[...plans.data]
        .sort((a, b) => Number(a.price) - Number(b.price))
        .map((plan) => {
          const mine = plan.id === current.id;
          const free = Number(plan.price) === 0;
          return (
            <Card key={plan.id} style={mine ? { borderColor: colors.primary, borderWidth: 2 } : undefined}>
              <Text style={[typography.h3, { color: colors.text }]}>{planName(plan.name)}</Text>
              <Text style={[typography.h2, { color: colors.text }]}>
                {free ? t('core.free') : `${formatMoney(plan.price, plan.currency)} / ${t('core.month')}`}
              </Text>
              {plan.entitlements
                .filter((item) => Boolean(item.numericValue))
                .map((item) => (
                  <View key={item.id} style={styles.row}>
                    <Check size={16} color={colors.success} />
                    <Text style={small}>
                      {t('core.upTo', { count: item.numericValue! })} {FEATURE[item.featureKey] ? t(FEATURE[item.featureKey]) : humanize(item.featureKey)}
                    </Text>
                  </View>
                ))}
              {mine && (free || !canPay) ? (
                <Text style={[typography.bodyStrong, { color: colors.primaryDark }]}>{t('core.thisIsYourPlan')}</Text>
              ) : !free && canPay ? (
                <Button
                  label={t(mine ? 'core.renew' : 'core.choosePlan')}
                  variant={mine ? 'secondary' : 'primary'}
                  loading={pay.isPending && pay.variables === plan.id}
                  disabled={pay.isPending}
                  onPress={() => pay.mutate(plan.id)}
                />
              ) : null}
            </Card>
          );
        })}

      {payments.data?.length ? (
        <View>
          <SectionHeader title={t('core.payments')} />
          <Card>
            {payments.data.map((payment, index) => (
              <View key={payment.id} style={[styles.row, index > 0 && { borderTopWidth: borderWidth.thin, borderTopColor: colors.border, paddingTop: spacing.sm }]}>
                <View style={styles.fill}>
                  <Text style={[typography.bodyStrong, { color: colors.text }]}>{planName(payment.plan?.name)}</Text>
                  <Text style={small}>{date(payment.createdAt, { dateStyle: 'medium' })}</Text>
                </View>
                <View style={styles.end}>
                  <Text style={[typography.bodyStrong, { color: colors.text }]}>{formatMoney(payment.amount, payment.currency)}</Text>
                  <Text style={small}>{humanize(payment.paymentStatus)}</Text>
                  {payment.paymentStatus === 'PENDING' ? (
                    <Button
                      label={t('ui.check-payment-status')}
                      variant="ghost"
                      size="sm"
                      loading={check.isPending && check.variables === payment.id}
                      onPress={() => check.mutate(payment.id)}
                    />
                  ) : null}
                </View>
              </View>
            ))}
          </Card>
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { gap: spacing.lg, paddingBottom: spacing.xxxl },
  tight: { gap: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  fill: { flex: 1 },
  end: { alignItems: 'flex-end' },
});
