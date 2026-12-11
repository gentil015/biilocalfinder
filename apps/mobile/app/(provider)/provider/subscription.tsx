import { useI18n } from '@/src/i18n';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ArrowUpRight, CreditCard, RefreshCw, WalletCards } from '@/src/components/icons';
import { useState } from 'react';
import { Linking, RefreshControl, View } from 'react-native';
import { AppScreenHeader } from '@/src/components/ui/AppScreenHeader';
import { Badge } from '@/src/components/ui/Badges';
import { Button } from '@/src/components/ui/Button';
import { Card, SectionHeader } from '@/src/components/ui/Card';
import { IconButton } from '@/src/components/ui/IconButton';
import { Notice } from '@/src/components/ui/Notice';
import { Screen } from '@/src/components/ui/Screen';
import { ErrorState, LoadingState } from '@/src/components/ui/States';
import { Text } from '@/src/components/ui/Typography';
import {
  useMySubscription,
  useSubscriptionHistory,
  useSubscriptionPayments,
  useSubscriptionPlans,
  useSubscriptionUsage,
  queryKeys,
} from '@/src/hooks/queries';
import { subscriptionsApi, type SubscriptionPlan } from '@/src/services/api/endpoints/subscriptions';
import { toApiError } from '@/src/services/api/errors';
import { useTheme } from '@/src/theme/ThemeProvider';
import { formatMoney } from '@/src/utils/format';
import { DEFAULT_CURRENCY } from '@/src/constants/config';

function planPrice(plan: SubscriptionPlan, perMonth: string) {
  const amount = Number(plan.price);
  return `${formatMoney(Number.isFinite(amount) ? amount : plan.price, plan.currency)}${perMonth}`;
}

function formatDate(value: string | null) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date.toLocaleDateString();
}

export default function SubscriptionScreen() {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const { colors, spacing, radius, typography, borderWidth, elevation, hit, layout } = useTheme();
  const subscription = useMySubscription();
  const usage = useSubscriptionUsage();
  const plans = useSubscriptionPlans();
  const payments = useSubscriptionPayments();
  const history = useSubscriptionHistory();
  const [notice, setNotice] = useState<{ message: string; tone: 'success' | 'error' } | null>(null);

  const refreshing =
    subscription.isFetching ||
    usage.isFetching ||
    plans.isFetching ||
    payments.isFetching ||
    history.isFetching;

  const refresh = () => {
    void Promise.all([
      subscription.refetch(),
      usage.refetch(),
      plans.refetch(),
      payments.refetch(),
      history.refetch(),
    ]);
  };

  const invalidateSubscription = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.subscriptions }),
      queryClient.invalidateQueries({ queryKey: queryKeys.subscriptionUsage }),
      queryClient.invalidateQueries({ queryKey: queryKeys.subscriptionHistory }),
      queryClient.invalidateQueries({ queryKey: queryKeys.subscriptionPayments }),
    ]);
  };

  const checkout = useMutation({
    mutationFn: (plan: SubscriptionPlan) => subscriptionsApi.initializePayment(plan.id),
    onSuccess: async (result) => {
      setNotice({ tone: 'success', message: t("ui.checkout-opened-your-plan-will") });
      await Linking.openURL(result.checkoutUrl);
      await invalidateSubscription();
    },
    onError: (error) => setNotice({ tone: 'error', message: toApiError(error).message }),
  });

  const renew = useMutation({
    mutationFn: () => subscriptionsApi.renew(),
    onSuccess: async (result) => {
      setNotice({ tone: 'success', message: t("ui.renewal-checkout-opened") });
      await Linking.openURL(result.checkoutUrl);
      await invalidateSubscription();
    },
    onError: (error) => setNotice({ tone: 'error', message: toApiError(error).message }),
  });

  const downgrade = useMutation({
    mutationFn: (plan: SubscriptionPlan) => subscriptionsApi.downgrade(plan.id),
    onSuccess: async (result) => {
      setNotice({
        tone: 'success',
        message: `Downgrade to ${result.requestedPlan.name} recorded. It takes effect on ${formatDate(result.effectiveAt) ?? t('subscription.notAvailable')}.`,
      });
      await invalidateSubscription();
    },
    onError: (error) => setNotice({ tone: 'error', message: toApiError(error).message }),
  });

  const statusCheck = useMutation({
    mutationFn: (transactionId: string) => subscriptionsApi.paymentStatus(transactionId),
    onSuccess: async (transaction) => {
      setNotice({
        tone: transaction.paymentStatus === 'SUCCEEDED' ? 'success' : 'error',
        message:
          transaction.paymentStatus === 'SUCCEEDED'
            ? t("ui.payment-verified-and-subscription-activated")
            : transaction.paymentStatus === 'FAILED'
              ? transaction.failureReason ?? t("ui.payment-failed")
              : t("ui.payment-is-still-pending-verification"),
      });
      await invalidateSubscription();
    },
    onError: (error) => setNotice({ tone: 'error', message: toApiError(error).message }),
  });

  const cardStyle = {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: borderWidth.thin,
    borderRadius: radius.lg,
  };

  if (subscription.isError || usage.isError || plans.isError) {
    return (
      <Screen contentStyle={{ gap: spacing.lg, maxWidth: layout.maxContentWidth, width: '100%' }}>
        <AppScreenHeader eyebrow={t("messaging.providerWorkspace")} title={t("ui.subscription")} subtitle={t("ui.plans-and-billing")} />
        <ErrorState message={t("ui.subscription-data-could-not-be")} onRetry={refresh} />
      </Screen>
    );
  }

  if (subscription.isLoading || usage.isLoading || plans.isLoading) {
    return (
      <Screen contentStyle={{ gap: spacing.lg, maxWidth: layout.maxContentWidth, width: '100%' }}>
        <AppScreenHeader eyebrow={t("messaging.providerWorkspace")} title={t("ui.subscription")} subtitle={t("ui.plans-and-billing")} />
        <LoadingState label={t("ui.loading-subscription")} />
      </Screen>
    );
  }

  const current = subscription.data;
  const currentPlan = current?.plan ?? usage.data?.plan;
  const remaining = usage.data?.remainingServiceSlots;

  return (
    <Screen
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.primary} />}
      contentStyle={{ gap: spacing.lg, paddingBottom: spacing.xxl, maxWidth: layout.maxContentWidth, width: '100%' }}
    >
      <AppScreenHeader
        eyebrow={t("messaging.providerWorkspace")}
        title={t("ui.subscription")}
        subtitle={t("ui.plans-service-capacity-and-payment")}
        back
        large
        action={
          <IconButton
            icon={<RefreshCw size={19} />}
            label={t("ui.refresh-subscription")}
            size={hit.min}
            disabled={refreshing}
            onPress={refresh}
          />
        }
      />

      {notice ? <Notice message={notice.message} tone={notice.tone} /> : null}

      <Card variant="elevated" style={[cardStyle, elevation.subtle]}>
        <SectionHeader
          title={t("ui.current-plan")}
          action={<Badge label={current?.status ?? 'ACTIVE'} tone={current?.status === 'ACTIVE' ? 'success' : 'neutral'} />}
        />
        <View style={{ gap: spacing.md }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
            <CreditCard size={22} color={colors.primaryDark} />
            <View style={{ flex: 1 }}>
              <Text style={[typography.h2, { color: colors.text }]}>{currentPlan?.name ?? t("ui.free")}</Text>
              <Text style={[typography.small, { color: colors.textMuted }]}>
                {currentPlan
                  ? planPrice(currentPlan, t('subscription.perMonth'))
                  : formatMoney(0, DEFAULT_CURRENCY)}
              </Text>
            </View>
          </View>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            <View style={{ flexGrow: 1, minWidth: 145, gap: spacing.xs, backgroundColor: colors.surfaceAlt, borderRadius: radius.md, padding: spacing.md }}>
              <Text style={[typography.caption, { color: colors.textMuted }]}>{t("ui.published-services")}</Text>
              <Text style={[typography.h3, { color: colors.text }]}>
                {usage.data?.publishedServices ?? 0}/{usage.data?.maxActiveServices ?? t("ui.unlimited")}
              </Text>
            </View>
            <View style={{ flexGrow: 1, minWidth: 145, gap: spacing.xs, backgroundColor: colors.surfaceAlt, borderRadius: radius.md, padding: spacing.md }}>
              <Text style={[typography.caption, { color: colors.textMuted }]}>{t("ui.remaining-slots")}</Text>
              <Text style={[typography.h3, { color: colors.text }]}>{remaining ?? t("ui.unlimited-2")}</Text>
            </View>
            <View style={{ flexGrow: 1, minWidth: 145, gap: spacing.xs, backgroundColor: colors.surfaceAlt, borderRadius: radius.md, padding: spacing.md }}>
              <Text style={[typography.caption, { color: colors.textMuted }]}>{t("ui.portfolio-photos")}</Text>
              <Text style={[typography.h3, { color: colors.text }]}>
                {usage.data?.portfolioImages ?? 0}/{usage.data?.maxPortfolioImages ?? t("ui.unlimited")}
              </Text>
            </View>
            <View style={{ flexGrow: 1, minWidth: 145, gap: spacing.xs, backgroundColor: colors.surfaceAlt, borderRadius: radius.md, padding: spacing.md }}>
              <Text style={[typography.caption, { color: colors.textMuted }]}>{t("ui.portfolio-videos")}</Text>
              <Text style={[typography.h3, { color: colors.text }]}>
                {usage.data?.portfolioVideos ?? 0}/{usage.data?.maxPortfolioVideos ?? t("ui.unlimited")}
              </Text>
            </View>
          </View>

          <View style={{ gap: spacing.xs }}>
            <Text style={[typography.small, { color: colors.textSecondary }]}>{t("ui.start")} {formatDate(current?.startDate ?? null) ?? t('subscription.notAvailable')}</Text>
            <Text style={[typography.small, { color: colors.textSecondary }]}>{t("ui.expiration")} {formatDate(current?.endDate ?? null) ?? t('subscription.notAvailable')}</Text>
          </View>

          {current?.status === 'ACTIVE' ? (
            <Button
              label={t("ui.renew-subscription")}
              variant="secondary"
              icon={<RefreshCw size={16} />}
              loading={renew.isPending}
              onPress={() => renew.mutate()}
              fullWidth
            />
          ) : null}
        </View>
      </Card>

      <Card style={cardStyle}>
        <SectionHeader title={t("ui.plans")} subtitle={t("ui.choose-the-plan-that-matches")} />
        <View style={{ gap: spacing.md }}>
          {(plans.data ?? []).map((plan) => {
            const isCurrent = plan.id === currentPlan?.id;
            const currentPrice = Number(currentPlan?.price ?? 0);
            const planPriceNumber = Number(plan.price);
            const isUpgrade = planPriceNumber > currentPrice;

            return (
              <Card
                key={plan.id}
                variant={isCurrent ? 'muted' : 'flat'}
                style={{
                  borderColor: isCurrent ? colors.primary : colors.border,
                  borderWidth: isCurrent ? 2 : borderWidth.thin,
                  borderRadius: radius.md,
                }}
              >
                <View style={{ gap: spacing.sm }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: spacing.sm }}>
                    <View style={{ flex: 1 }}>
                      <Text style={[typography.h3, { color: colors.text }]}>{plan.name}</Text>
                      <Text style={[typography.bodyStrong, { color: colors.primaryDark }]}>{planPrice(plan, t('subscription.perMonth'))}</Text>
                    </View>
                    {isCurrent ? <Badge label={t("ui.current")} tone="success" /> : null}
                  </View>

                  {plan.description ? (
                    <Text style={[typography.small, { color: colors.textSecondary }]}>{plan.description}</Text>
                  ) : null}

                  {plan.entitlements
                    .filter((entitlement) => entitlement.numericValue !== null)
                    .map((entitlement) => (
                      <Text key={entitlement.id} style={[typography.small, { color: colors.textSecondary }]}>
                        • {entitlement.featureKey.replaceAll('_', ' ')}: {entitlement.numericValue}
                      </Text>
                    ))}

                  {!isCurrent ? (
                    <Button
                      label={isUpgrade ? `Upgrade to ${plan.name}` : `Downgrade to ${plan.name}`}
                      variant={isUpgrade ? 'primary' : 'secondary'}
                      icon={isUpgrade ? <ArrowUpRight size={16} /> : undefined}
                      loading={isUpgrade ? checkout.isPending : downgrade.isPending}
                      disabled={checkout.isPending || downgrade.isPending}
                      onPress={() => (isUpgrade ? checkout.mutate(plan) : downgrade.mutate(plan))}
                      fullWidth
                      size="sm"
                    />
                  ) : null}
                </View>
              </Card>
            );
          })}
        </View>
      </Card>

      <Card style={cardStyle}>
        <SectionHeader title={t("ui.payment-history")} subtitle={t("ui.checkout-references-and-verification-status")} />
        {payments.isLoading ? (
          <LoadingState label={t("ui.loading-payments")} />
        ) : (payments.data?.length ?? 0) === 0 ? (
          <Text style={[typography.small, { color: colors.textMuted }]}>{t("ui.no-payment-transactions-yet")}</Text>
        ) : (
          <View style={{ gap: spacing.sm }}>
            {payments.data?.map((payment) => (
              <Card key={payment.id} variant="muted" style={{ borderRadius: radius.md }}>
                <View style={{ gap: spacing.xs }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm }}>
                    <View style={{ flex: 1 }}>
                      <Text style={[typography.bodyStrong, { color: colors.text }]}>{payment.plan?.name ?? t("ui.subscription")}</Text>
                      <Text style={[typography.caption, { color: colors.textMuted }]}>
                        {payment.currency} {Number(payment.amount).toLocaleString()}
                      </Text>
                    </View>
                    <Badge
                      label={payment.paymentStatus}
                      tone={payment.paymentStatus === 'SUCCEEDED' ? 'success' : 'neutral'}
                    />
                  </View>
                  <Text style={[typography.caption, { color: colors.textMuted }]}>
                    {payment.merchantReference ?? payment.transactionReference ?? payment.id}
                  </Text>
                  <Text style={[typography.caption, { color: colors.textMuted }]}>
                    {formatDate(payment.createdAt) ?? t('subscription.notAvailable')}
                  </Text>
                  {payment.paymentStatus === 'PENDING' ? (
                    <Button
                      label={t("ui.check-payment-status")}
                      variant="secondary"
                      size="sm"
                      loading={statusCheck.isPending}
                      onPress={() => statusCheck.mutate(payment.id)}
                    />
                  ) : null}
                </View>
              </Card>
            ))}
          </View>
        )}
      </Card>

      <Card style={cardStyle}>
        <SectionHeader title={t("ui.subscription-history")} />
        {history.isLoading ? (
          <LoadingState label={t("ui.loading-history")} />
        ) : (history.data?.length ?? 0) === 0 ? (
          <Text style={[typography.small, { color: colors.textMuted }]}>{t("ui.no-subscription-changes-yet")}</Text>
        ) : (
          <View style={{ gap: spacing.sm }}>
            {history.data?.map((item) => (
              <View key={item.id} style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' }}>
                <WalletCards size={18} color={colors.primaryDark} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={[typography.bodyStrong, { color: colors.text }]}>
                    {item.action.replaceAll('_', ' ')}
                  </Text>
                  {item.reason ? (
                    <Text style={[typography.caption, { color: colors.textMuted }]}>{item.reason}</Text>
                  ) : null}
                  <Text style={[typography.caption, { color: colors.textMuted }]}>{formatDate(item.effectiveAt) ?? t('subscription.notAvailable')}</Text>
                </View>
              </View>
            ))}
          </View>
        )}
      </Card>
    </Screen>
  );
}
