import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AppState, Linking, RefreshControl, StyleSheet, View } from 'react-native';
import { ArrowLeft, Check } from '@/src/components/icons';
import { planName, ReasonList, usePlans } from '@/src/components/domain/PlanReasons';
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
import { subscriptionsApi, type SubscriptionPlan } from '@/src/services/api/endpoints/subscriptions';
import { toApiError } from '@/src/services/api/errors';
import { useTheme } from '@/src/theme/ThemeProvider';
import { borderWidth, spacing, typography } from '@/src/theme/metrics';
import { formatMoney, humanize } from '@/src/utils/format';
import { madeFor, nextStep, pricePerDay, reasonsFor } from '@/src/utils/plan-reasons';

const FEATURE: Record<string, TranslationKey> = {
  max_active_services: 'core.wordServices',
  max_portfolio_images: 'core.wordPhotos',
  max_portfolio_videos: 'core.wordVideos',
};

/** The reasons shown at once; the rest opens with one press. */
const SHOWN = 5;

export default function PlanScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { t, date } = useI18n();
  const { colors } = useTheme();
  const subscription = useMySubscription();
  const usage = useSubscriptionUsage();
  const payments = useSubscriptionPayments();
  const kind = usage.data?.plan.workspaceType;
  const plans = usePlans(kind, usage.isSuccess);
  const online = useQuery({ queryKey: ['payments', 'availability'], queryFn: subscriptionsApi.paymentAvailability });
  const [opened, setOpened] = useState(false);
  const [allReasons, setAllReasons] = useState<string | null>(null);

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
  const list = plans.data;
  const { publishedServices, maxActiveServices, portfolioImages, maxPortfolioImages, portfolioVideos, maxPortfolioVideos } = usage.data;
  const usedUp = [
    { key: 'max_active_services', label: t('plan.services'), used: publishedServices, limit: maxActiveServices },
    { key: 'max_portfolio_images', label: t('plan.photos'), used: portfolioImages, limit: maxPortfolioImages },
    { key: 'max_portfolio_videos', label: t('plan.videos'), used: portfolioVideos, limit: maxPortfolioVideos },
  ].filter((item) => item.limit != null && item.limit > 0 && item.used >= item.limit);
  // The list carries what each plan allows; the plan on the account may not.
  const step = nextStep(list, list.find((plan) => plan.id === current.id) ?? current, usedUp.map((item) => item.key));
  const askFor = (plan: SubscriptionPlan) =>
    void Linking.openURL(`mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(`${t('plan.ask')}: ${planName(plan.name)} (${plan.workspaceType ?? ''})`)}`).catch(() => undefined);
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
        {usedUp.length > 0 ? (
          <Text style={[typography.small, { color: colors.text }]}>{t('plan.fullNow', { things: usedUp.map((item) => item.label).join(', ') })}</Text>
        ) : null}
        <Text style={small}>{t('plan.noCut')}</Text>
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

      {list.map((plan, index) => {
        const mine = plan.id === current.id;
        const free = Number(plan.price) === 0;
        const reasons = index > 0 ? reasonsFor(plan, list[index - 1]) : [];
        const forWhom = madeFor(plan);
        const open = allReasons === plan.id;
        return (
          <Card key={plan.id} style={[styles.plan, (mine || plan.id === step?.id) && { borderColor: colors.primary, borderWidth: 2 }]}>
            <View style={styles.tight}>
              {plan.id === step?.id ? <Text style={[typography.bodyStrong, { color: colors.primary }]}>{t('plan.next')}</Text> : null}
              <Text accessibilityRole="header" style={[typography.h3, { color: colors.text }]}>{planName(plan.name)}</Text>
              {forWhom ? <Text style={small}>{t(forWhom)}</Text> : null}
              <Text style={[typography.h2, { color: colors.text }]}>
                {free ? t('core.free') : `${formatMoney(plan.price, plan.currency)} / ${t('core.month')}`}
              </Text>
              {!free && plan.billingInterval === 'MONTHLY' ? (
                <Text style={small}>{t('plan.day', { price: formatMoney(pricePerDay(plan.price), plan.currency) })}</Text>
              ) : null}
            </View>
            {reasons.length > 0 ? (
              <>
                <Text style={[typography.bodyStrong, { color: colors.textSecondary }]}>{t('plan.plus', { plan: planName(list[index - 1].name) })}</Text>
                <ReasonList reasons={open ? reasons : reasons.slice(0, SHOWN)} />
                {!open && reasons.length > SHOWN ? (
                  <Button label={t('plan.more')} variant="ghost" size="sm" onPress={() => setAllReasons(plan.id)} />
                ) : null}
              </>
            ) : (
              plan.entitlements
                .filter((item) => Boolean(item.numericValue))
                .map((item) => (
                  <View key={item.id} style={styles.row}>
                    <Check size={16} color={colors.success} />
                    <Text style={small}>
                      {t('core.upTo', { count: item.numericValue! })} {FEATURE[item.featureKey] ? t(FEATURE[item.featureKey]) : humanize(item.featureKey)}
                    </Text>
                  </View>
                ))
            )}
            {mine && (free || !canPay) ? (
              <Text style={[typography.bodyStrong, { color: colors.primaryDark }]}>{t('core.thisIsYourPlan')}</Text>
            ) : free ? null : canPay ? (
              <Button
                label={t(mine ? 'core.renew' : 'core.choosePlan')}
                variant={mine ? 'secondary' : 'primary'}
                loading={pay.isPending && pay.variables === plan.id}
                disabled={pay.isPending}
                onPress={() => pay.mutate(plan.id)}
              />
            ) : (
              <Button label={t('plan.ask')} onPress={() => askFor(plan)} />
            )}
          </Card>
        );
      })}
      <Text style={small}>{t('plan.web')}</Text>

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
  plan: { gap: spacing.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  fill: { flex: 1 },
  end: { alignItems: 'flex-end' },
});
