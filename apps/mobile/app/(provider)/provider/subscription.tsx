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

function planPrice(plan: SubscriptionPlan) {
  const amount = Number(plan.price);
  return `${formatMoney(Number.isFinite(amount) ? amount : plan.price, plan.currency)}/month`;
}

function formatDate(value: string | null) {
  if (!value) return 'No expiration date';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Not available' : date.toLocaleDateString();
}

export default function SubscriptionScreen() {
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
      setNotice({ tone: 'success', message: 'Checkout opened. Your plan will activate only after payment verification.' });
      await Linking.openURL(result.checkoutUrl);
      await invalidateSubscription();
    },
    onError: (error) => setNotice({ tone: 'error', message: toApiError(error).message }),
  });

  const renew = useMutation({
    mutationFn: () => subscriptionsApi.renew(),
    onSuccess: async (result) => {
      setNotice({ tone: 'success', message: 'Renewal checkout opened.' });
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
        message: `Downgrade to ${result.requestedPlan.name} recorded. It takes effect on ${formatDate(result.effectiveAt)}.`,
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
            ? 'Payment verified and subscription activated.'
            : transaction.paymentStatus === 'FAILED'
              ? transaction.failureReason ?? 'Payment failed.'
              : 'Payment is still pending verification.',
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
        <AppScreenHeader eyebrow="Provider workspace" title="Subscription" subtitle="Plans and billing" />
        <ErrorState message="Subscription data could not be loaded." onRetry={refresh} />
      </Screen>
    );
  }

  if (subscription.isLoading || usage.isLoading || plans.isLoading) {
    return (
      <Screen contentStyle={{ gap: spacing.lg, maxWidth: layout.maxContentWidth, width: '100%' }}>
        <AppScreenHeader eyebrow="Provider workspace" title="Subscription" subtitle="Plans and billing" />
        <LoadingState label="Loading subscription…" />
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
        eyebrow="Provider workspace"
        title="Subscription"
        subtitle="Plans, service capacity and payment history"
        back
        large
        action={
          <IconButton
            icon={<RefreshCw size={19} />}
            label="Refresh subscription"
            size={hit.min}
            disabled={refreshing}
            onPress={refresh}
          />
        }
      />

      {notice ? <Notice message={notice.message} tone={notice.tone} /> : null}

      <Card variant="elevated" style={[cardStyle, elevation.subtle]}>
        <SectionHeader
          title="Current plan"
          action={<Badge label={current?.status ?? 'ACTIVE'} tone={current?.status === 'ACTIVE' ? 'success' : 'neutral'} />}
        />
        <View style={{ gap: spacing.md }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
            <CreditCard size={22} color={colors.primaryDark} />
            <View style={{ flex: 1 }}>
              <Text style={[typography.h2, { color: colors.text }]}>{currentPlan?.name ?? 'Free'}</Text>
              <Text style={[typography.small, { color: colors.textMuted }]}>
                {currentPlan ? planPrice(currentPlan) : formatMoney(0, DEFAULT_CURRENCY)}
              </Text>
            </View>
          </View>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            <View style={{ flexGrow: 1, minWidth: 145, gap: spacing.xs, backgroundColor: colors.surfaceAlt, borderRadius: radius.md, padding: spacing.md }}>
              <Text style={[typography.caption, { color: colors.textMuted }]}>Published services</Text>
              <Text style={[typography.h3, { color: colors.text }]}>
                {usage.data?.publishedServices ?? 0}/{usage.data?.maxActiveServices ?? 'Unlimited'}
              </Text>
            </View>
            <View style={{ flexGrow: 1, minWidth: 145, gap: spacing.xs, backgroundColor: colors.surfaceAlt, borderRadius: radius.md, padding: spacing.md }}>
              <Text style={[typography.caption, { color: colors.textMuted }]}>Remaining slots</Text>
              <Text style={[typography.h3, { color: colors.text }]}>{remaining ?? 'Unlimited'}</Text>
            </View>
          </View>

          <View style={{ gap: spacing.xs }}>
            <Text style={[typography.small, { color: colors.textSecondary }]}>Start: {formatDate(current?.startDate ?? null)}</Text>
            <Text style={[typography.small, { color: colors.textSecondary }]}>Expiration: {formatDate(current?.endDate ?? null)}</Text>
          </View>

          {current?.status === 'ACTIVE' ? (
            <Button
              label="Renew subscription"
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
        <SectionHeader title="Plans" subtitle="Choose the plan that matches your business" />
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
                      <Text style={[typography.bodyStrong, { color: colors.primaryDark }]}>{planPrice(plan)}</Text>
                    </View>
                    {isCurrent ? <Badge label="Current" tone="success" /> : null}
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
        <SectionHeader title="Payment history" subtitle="Checkout references and verification status" />
        {payments.isLoading ? (
          <LoadingState label="Loading payments…" />
        ) : (payments.data?.length ?? 0) === 0 ? (
          <Text style={[typography.small, { color: colors.textMuted }]}>No payment transactions yet.</Text>
        ) : (
          <View style={{ gap: spacing.sm }}>
            {payments.data?.map((payment) => (
              <Card key={payment.id} variant="muted" style={{ borderRadius: radius.md }}>
                <View style={{ gap: spacing.xs }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm }}>
                    <View style={{ flex: 1 }}>
                      <Text style={[typography.bodyStrong, { color: colors.text }]}>{payment.plan?.name ?? 'Subscription'}</Text>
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
                    {formatDate(payment.createdAt)}
                  </Text>
                  {payment.paymentStatus === 'PENDING' ? (
                    <Button
                      label="Check payment status"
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
        <SectionHeader title="Subscription history" />
        {history.isLoading ? (
          <LoadingState label="Loading history…" />
        ) : (history.data?.length ?? 0) === 0 ? (
          <Text style={[typography.small, { color: colors.textMuted }]}>No subscription changes yet.</Text>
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
                  <Text style={[typography.caption, { color: colors.textMuted }]}>{formatDate(item.effectiveAt)}</Text>
                </View>
              </View>
            ))}
          </View>
        )}
      </Card>
    </Screen>
  );
}
