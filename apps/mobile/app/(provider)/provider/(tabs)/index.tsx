import { useRouter } from 'expo-router';
import {
  ArrowRight,
  BadgeCheck,
  BarChart3,
  Bell,
  CalendarDays,
  Check,
  ClipboardList,
  CreditCard,
  Eye,
  Images,
  MessageSquareText,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  UserRound,
  Wrench,
} from '@/src/components/icons';
import { type ReactNode } from 'react';
import { Pressable, RefreshControl, StyleSheet, View } from 'react-native';
import { Text } from '@/src/components/ui/Typography';
import { RequestCard } from '@/src/components/domain/RequestCard';
import { BookingCard } from '@/src/components/domain/BookingCard';
import { Badge, VerificationBadge } from '@/src/components/ui/Badges';
import { Button } from '@/src/components/ui/Button';
import { Card, SectionHeader } from '@/src/components/ui/Card';
import { HeroIconButton, HeroStat, HeroStats, ProviderHero } from '@/src/components/layout/ProviderHero';
import { Notice } from '@/src/components/ui/Notice';
import { Screen } from '@/src/components/ui/Screen';
import { ListSkeleton, Skeleton } from '@/src/components/ui/Skeleton';
import { EmptyState, ErrorState } from '@/src/components/ui/States';
import { useBookings, useIncomingRequests, useNotifications, useProviderAnalytics, useProviderProfile, useVerification } from '@/src/hooks/queries';
import { useStatusLabels } from '@/src/i18n/status';
import { useI18n } from '@/src/i18n';
import { useAuthStore } from '@/src/stores/auth.store';
import type { VerificationStatus } from '@/src/types/api';
import { useTheme } from '@/src/theme/ThemeProvider';
import { elevation } from '@/src/theme/elevation';
import { borderWidth, radius, spacing, typography } from '@/src/theme/metrics';
import { humanize, } from '@/src/utils/format';
import { withoutPhoneVerificationSteps } from '@/src/utils/verification';

function asCount(value: unknown): number | null {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value))) return Number(value);
  return null;
}

function asStringList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
}

function asNamedCount(value: unknown): { name: string; count: number | null } | null {
  if (!value || typeof value !== 'object') return null;
  const record = value as Record<string, unknown>;
  if (typeof record.serviceName !== 'string' || !record.serviceName.trim()) return null;
  return { name: record.serviceName, count: asCount(record.count) };
}

type PriorityRoute = '/verification' | '/verify-email' | '/provider/portfolio' | '/provider/requests' | '/provider/profile';

function RailAction({ label, onPress }: { label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={8}>
      <Text style={[typography.small, { color: colors.primaryDark, fontWeight: '700' }]}>{label}</Text>
    </Pressable>
  );
}

export default function ProviderOverviewScreen() {
  const router = useRouter();
  const { t } = useI18n();
  const statusLabels = useStatusLabels();
  const { colors, spacing, radius, typography } = useTheme();
  const user = useAuthStore((state) => state.user);
  const notifications = useNotifications();
  const analytics = useProviderAnalytics();
  const requests = useIncomingRequests();
  const bookings = useBookings(true);
  const verification = useVerification();
  const profile = useProviderProfile();
  const refreshing = analytics.isFetching || requests.isFetching || bookings.isFetching || verification.isFetching || profile.isFetching;

  const nextSteps = withoutPhoneVerificationSteps(asStringList(verification.data?.nextSteps));
  const verificationStatus = String(verification.data?.status ?? profile.data?.verificationStatus ?? 'UNVERIFIED');
  const subscriptionStatus = profile.data?.subscriptionStatus ?? null;
  const flags = {
    email: verification.data?.emailVerified === true,
    identity: verification.data?.identityVerified === true || verificationStatus === 'VERIFIED',
    review: verificationStatus === 'VERIFIED',
  };
  const completedSteps = Object.values(flags).filter(Boolean).length;
  const steps = [
    { label: t('provider.check.email'), done: flags.email },
    { label: t('provider.check.identity'), done: flags.identity },
    { label: t('provider.check.review'), done: flags.review },
  ];
  const profileViews = asCount(analytics.data?.profileViews);
  const serviceViews = asCount(analytics.data?.serviceViews);
  const requestCount = asCount(analytics.data?.requests);
  const quotesSent = asCount(analytics.data?.quotesSent);
  const bookingCount = asCount(analytics.data?.bookings);
  const conversionRate = asCount(analytics.data?.conversionRate);
  const topSearchedService = asNamedCount(analytics.data?.topSearchedService);
  const mostViewedService = asNamedCount(analytics.data?.mostViewedService);
  const periodLabel = typeof analytics.data?.periodLabel === 'string' ? analytics.data.periodLabel : undefined;
  const funnel = [
    { label: t('provider.metric.profileViews'), value: profileViews, icon: <Eye size={16} color={colors.primaryDark} /> },
    { label: t('provider.metric.serviceViews'), value: serviceViews, icon: <Wrench size={16} color={colors.primaryDark} /> },
    { label: t('provider.metric.requests'), value: requestCount, icon: <ClipboardList size={16} color={colors.primaryDark} /> },
    { label: t('provider.metric.quotesSent'), value: quotesSent, icon: <MessageSquareText size={16} color={colors.primaryDark} /> },
    { label: t('provider.metric.bookings'), value: bookingCount, icon: <CalendarDays size={16} color={colors.primaryDark} /> },
  ];
  const funnelMax = Math.max(0, ...funnel.map((step) => step.value ?? 0));
  const openRequest = requests.data?.some((request) => request.status === 'OPEN');
  const unreadCount = notifications.data?.unreadCount ?? 0;
  const businessName =
    profile.data?.businessName ??
    (user?.firstName ? t('provider.greeting', { name: user.firstName }) : t('provider.yourBusiness'));
  const subtitle = user?.email ?? t("ui.manage-your-business-at-a-glance");

  const contactStep = nextSteps.find((step) => step === 'VERIFY_EMAIL');
  const priority: { title: string; message: string; route: PriorityRoute; icon: ReactNode } | null = nextSteps.length
    ? {
        title: contactStep
          ? t('provider.priority.verifyEmail')
          : t('provider.priority.completeVerification'),
        message: t('provider.priority.next', { steps: nextSteps.map(humanize).join(', ') }),
        route: contactStep ? '/verify-email' : '/verification',
        icon: <ShieldAlert size={20} color={colors.warning} />,
      }
    : profileViews !== null && profileViews > 0 && requestCount === 0
      ? {
          title: t('provider.priority.viewsTitle'),
          message: t('provider.priority.viewsBody', {
            period: periodLabel ? periodLabel.toLowerCase() : t('provider.priority.viewsPeriod'),
          }),
          route: '/provider/portfolio',
          icon: <TrendingUp size={20} color={colors.primary} />,
        }
      : openRequest
        ? {
            title: t('provider.quick.respond.title'),
            message: t('provider.quick.respond.body'),
            route: '/provider/requests',
            icon: <ClipboardList size={20} color={colors.primary} />,
          }
        : profile.data && !profile.data.description?.trim()
          ? {
              title: t('provider.quick.description.title'),
              message: t('provider.quick.description.body'),
              route: '/provider/profile',
              icon: <UserRound size={20} color={colors.primary} />,
            }
          : null;

  const shortcuts = [
    { href: '/provider/insights' as const, labelKey: 'provider.shortcut.insights' as const, hintKey: 'provider.shortcut.insightsHint' as const, icon: BarChart3 },
    { href: '/provider/services' as const, labelKey: 'provider.shortcut.services' as const, hintKey: 'provider.shortcut.servicesHint' as const, icon: Wrench },
    { href: '/provider/subscription' as const, labelKey: 'provider.shortcut.subscription' as const, hintKey: 'provider.shortcut.subscriptionHint' as const, icon: CreditCard },
    { href: '/verification' as const, labelKey: 'provider.shortcut.verification' as const, hintKey: 'provider.shortcut.verificationHint' as const, icon: ShieldCheck },
    { href: '/provider/profile' as const, labelKey: 'provider.shortcut.profile' as const, hintKey: 'provider.shortcut.profileHint' as const, icon: UserRound },
    { href: '/provider/portfolio' as const, labelKey: 'provider.shortcut.portfolio' as const, hintKey: 'provider.shortcut.portfolioHint' as const, icon: Images },
  ];

  const cardStyle = {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: borderWidth.thin,
    borderRadius: radius.lg,
  };

  return (
    <Screen
      padded={false}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => void Promise.all([analytics.refetch(), requests.refetch(), bookings.refetch(), verification.refetch(), profile.refetch()])}
          tintColor={colors.primary}
        />
      }
      contentStyle={{ paddingBottom: spacing.xxxl }}
    >
      <ProviderHero
        eyebrow={t("messaging.providerWorkspace")}
        title={businessName}
        subtitle={subtitle}
        badges={
          <>
            <VerificationBadge status={verificationStatus as VerificationStatus} />
            {subscriptionStatus === 'ACTIVE' || subscriptionStatus === 'TRIALING' ? (
              <Badge label={`${humanize(subscriptionStatus)} plan`} tone="accent" />
            ) : null}
          </>
        }
        action={
          <>
            <HeroIconButton
              icon={<Bell size={20} color={colors.white} />}
              label={t('notifications.open')}
              badgeCount={unreadCount || undefined}
              onPress={() => router.push('/notifications')}
            />
            <HeroIconButton
              icon={<BarChart3 size={20} color={colors.white} />}
              label={t("ui.open-insights")}
              onPress={() => router.push('/provider/insights')}
            />
          </>
        }
      >
        <HeroStats>
          <HeroStat value={formatCount(profileViews)} label={t("ui.profile-views")} />
          <HeroStat value={formatCount(requestCount)} label={t("customer.requests.requests")} />
          <HeroStat value={formatCount(bookingCount)} label={t("customer.requests.bookings")} />
        </HeroStats>
      </ProviderHero>

      <View style={styles.body}>
        <Card variant="elevated" style={cardStyle}>
          <View style={styles.cardHeading}>
            <View style={[styles.iconTile, { backgroundColor: completedSteps === steps.length ? colors.successSoft : colors.warningSoft }]}>
              {completedSteps === steps.length ? (
                <ShieldCheck size={20} color={colors.success} />
              ) : (
                <ShieldAlert size={20} color={colors.warning} />
              )}
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={[typography.eyebrow, { color: colors.primary }]}>{t("ui.verification")}</Text>
              <View style={styles.inline}>
                <Text style={[typography.h3, { color: colors.text }]}>{statusLabels.verification(verificationStatus)}</Text>
                <Badge label={`${completedSteps} of ${steps.length} steps`} tone={completedSteps === steps.length ? 'success' : 'warning'} />
              </View>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("ui.manage-verification")}
              onPress={() => router.push('/verification')}
              hitSlop={8}
            >
              <ArrowRight size={18} color={colors.textMuted} />
            </Pressable>
          </View>

          {verification.isLoading ? (
            <View style={{ flexDirection: 'row', gap: spacing.sm }}>
              {steps.map((step) => (
                <Skeleton key={step.label} height={44} style={{ flex: 1 }} />
              ))}
            </View>
          ) : verification.isError ? (
            <Notice message={t("ui.verification-status-could-not-be")} tone="error" />
          ) : (
            <View style={{ gap: spacing.sm }}>
              <View style={[styles.progressTrack, { backgroundColor: colors.surfaceAlt }]}>
                <View
                  style={[
                    styles.progressFill,
                    {
                      backgroundColor: completedSteps === steps.length ? colors.success : colors.primary,
                      width: `${(completedSteps / steps.length) * 100}%` as `${number}%`,
                    },
                  ]}
                />
              </View>
              <View style={styles.stepRow}>
                {steps.map((step, index) => (
                  <View key={step.label} style={styles.stepItem}>
                    <View
                      style={[
                        styles.stepDot,
                        {
                          backgroundColor: step.done ? colors.primarySoft : colors.surfaceAlt,
                          borderColor: step.done ? colors.primary : colors.border,
                        },
                      ]}
                    >
                      {step.done ? (
                        <Check size={13} color={colors.primaryDark} />
                      ) : (
                        <Text style={[typography.caption, { color: colors.textMuted }]}>{index + 1}</Text>
                      )}
                    </View>
                    <Text style={[typography.caption, { color: step.done ? colors.text : colors.textMuted }]} numberOfLines={1}>
                      {step.label}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {nextSteps.length ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push('/verification')}
              style={[styles.alert, { backgroundColor: colors.warningSoft, borderColor: colors.warning }]}
            >
              <BadgeCheck size={18} color={colors.warning} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={[typography.bodyStrong, { color: colors.warning }]}>{t("ui.finish-your-verification")}</Text>
                <Text style={[typography.caption, { color: colors.warning }]}>{t("ui.next")} {nextSteps.map(humanize).join(', ')}</Text>
              </View>
              <ArrowRight size={18} color={colors.warning} />
            </Pressable>
          ) : null}
        </Card>

        {priority ? (
          <Card variant="elevated" style={[cardStyle, { borderColor: colors.primarySoft }]}>
            <View style={styles.priority}>
              <View style={[styles.iconTile, { backgroundColor: colors.primarySoft }]}>{priority.icon}</View>
              <View style={{ flex: 1, gap: spacing.xs }}>
                <Text style={[typography.eyebrow, { color: colors.primary }]}>{t("ui.next-best-action")}</Text>
                <Text style={[typography.h3, { color: colors.text }]}>{priority.title}</Text>
                <Text style={[typography.small, { color: colors.textSecondary }]}>{priority.message}</Text>
                <Button
                  label={t("language.continue")}
                  size="sm"
                  icon={<ArrowRight size={15} color={colors.white} />}
                  onPress={() => router.push(priority.route)}
                />
              </View>
            </View>
          </Card>
        ) : (
          <Notice message={t("ui.nothing-needs-attention-based-on")} tone="info" />
        )}

        <View>
          <SectionHeader
            title={t("ui.performance")}
            subtitle={periodLabel}
            action={<RailAction label={t("ui.insights")} onPress={() => router.push('/provider/insights')} />}
          />
          {analytics.isError ? (
            <ErrorState message={t("ui.analytics-could-not-be-loaded")} onRetry={() => void analytics.refetch()} />
          ) : analytics.isLoading ? (
            <View style={styles.metrics}>
              {Array.from({ length: 6 }, (_, index) => (
                <Skeleton key={index} height={84} style={styles.metric} />
              ))}
            </View>
          ) : (
            <View style={styles.metrics}>
              <Metric icon={<Eye size={16} color={colors.primaryDark} />} label={t("ui.profile-views")} value={formatCount(profileViews)} />
              <Metric icon={<Wrench size={16} color={colors.primaryDark} />} label={t("ui.service-views")} value={formatCount(serviceViews)} />
              <Metric icon={<ClipboardList size={16} color={colors.primaryDark} />} label={t("customer.requests.requests")} value={formatCount(requestCount)} />
              <Metric icon={<MessageSquareText size={16} color={colors.primaryDark} />} label={t("ui.quotes-sent")} value={formatCount(quotesSent)} />
              <Metric icon={<BadgeCheck size={16} color={colors.primaryDark} />} label={t("customer.requests.bookings")} value={formatCount(bookingCount)} />
              <Metric
                icon={<TrendingUp size={16} color={colors.primaryDark} />}
                label={t("ui.conversion")}
                value={conversionRate === null ? '—' : `${conversionRate}%`}
              />
            </View>
          )}
        </View>

        {!analytics.isError && !analytics.isLoading ? (
          <Card style={cardStyle}>
            <View style={{ gap: spacing.sm }}>
              <View style={styles.inline}>
                <View style={[styles.iconTileSmall, { backgroundColor: colors.primarySoft }]}>
                  <TrendingUp size={16} color={colors.primaryDark} />
                </View>
                <Text style={[typography.bodyStrong, { color: colors.text, flex: 1 }]}>{t("ui.activity-funnel")}</Text>
                <Text style={[typography.caption, { color: colors.textMuted }]}>{periodLabel ?? t("ui.current-period")}</Text>
              </View>
              {funnelMax === 0 ? (
                <Text style={[typography.small, { color: colors.textMuted }]}>
                  {t("ui.no-activity-recorded-yet-counts")}
                </Text>
              ) : (
                funnel.map((step) => {
                  const width = ((step.value ?? 0) / funnelMax) * 100;
                  return (
                    <View key={step.label} style={{ gap: spacing.xs }}>
                      <View style={styles.inline}>
                        <View style={{ width: 18, alignItems: 'center' }}>{step.icon}</View>
                        <Text style={[typography.small, { color: colors.textSecondary, flex: 1 }]}>{step.label}</Text>
                        <Text style={[typography.bodyStrong, { color: colors.text }]}>{formatCount(step.value)}</Text>
                      </View>
                      <View style={[styles.barTrack, { backgroundColor: colors.surfaceAlt }]}>
                        <View style={[styles.barFill, { backgroundColor: colors.primary, width: `${width}%` as `${number}%` }]} />
                      </View>
                    </View>
                  );
                })
              )}
              <View style={[styles.divider, { backgroundColor: colors.border }]} />
              <NamedCountRow label={t("ui.top-searched-service")} value={topSearchedService?.name} count={topSearchedService?.count} unit="searches" />
              <NamedCountRow label={t("ui.most-viewed-service")} value={mostViewedService?.name} count={mostViewedService?.count} unit="views" />
            </View>
          </Card>
        ) : null}

        <View>
          <SectionHeader
            title={t("ui.incoming-requests")}
            action={<RailAction label={t("ui.view-all")} onPress={() => router.push('/provider/requests')} />}
          />
          {requests.isError ? (
            <ErrorState message={t("ui.requests-could-not-be-loaded")} onRetry={() => void requests.refetch()} />
          ) : requests.isLoading ? (
            <ListSkeleton rows={3} />
          ) : requests.data?.length ? (
            <View style={{ gap: spacing.md }}>
              {requests.data.slice(0, 3).map((request) => (
                <RequestCard
                  key={request.id}
                  request={request}
                  onPress={() => router.push({ pathname: '/provider/request/[id]', params: { id: request.id } })}
                />
              ))}
            </View>
          ) : (
            <EmptyState title={t("ui.no-incoming-requests")} message={t("ui.new-client-requests-will-appear")} />
          )}
        </View>

        <View>
          <SectionHeader
            title={t("ui.upcoming-bookings")}
            action={<RailAction label={t("ui.view-all")} onPress={() => router.push('/provider/requests')} />}
          />
          {bookings.isError ? (
            <ErrorState message={t("ui.bookings-could-not-be-loaded")} onRetry={() => void bookings.refetch()} />
          ) : bookings.isLoading ? (
            <ListSkeleton rows={2} />
          ) : bookings.data?.length ? (
            <View style={{ gap: spacing.md }}>
              {bookings.data.slice(0, 3).map((booking) => (
                <BookingCard key={booking.id} booking={booking} onPress={() => router.push({ pathname: '/booking/[id]', params: { id: booking.id } })} />
              ))}
            </View>
          ) : (
            <EmptyState title={t("customer.requests.emptyBookings.title")} message={t("customer.requests.emptyBookings.body")} />
          )}
        </View>

        <View>
          <SectionHeader title={t("ui.shortcuts")} subtitle={t("ui.jump-straight-to-a-workspace")} />
          <View style={styles.shortcutGrid}>
            {shortcuts.map((shortcut) => {
              const Icon = shortcut.icon;
              return (
                <Pressable
                  key={shortcut.href}
                  accessibilityRole="button"
                  accessibilityLabel={t(shortcut.labelKey)}
                  onPress={() => router.push(shortcut.href)}
                  style={({ pressed }) => [
                    styles.shortcut,
                    { backgroundColor: colors.surface, borderColor: colors.border },
                    elevation.subtle,
                    pressed && styles.pressed,
                  ]}
                >
                  <View style={[styles.shortcutIcon, { backgroundColor: colors.primarySoft }]}>
                    <Icon size={18} color={colors.primaryDark} />
                  </View>
                  <View style={{ flex: 1, gap: 1 }}>
                    <Text style={[typography.small, { color: colors.text, fontWeight: '600' }]} numberOfLines={1}>
                      {t(shortcut.labelKey)}
                    </Text>
                    <Text style={[typography.caption, { color: colors.textMuted }]} numberOfLines={1}>
                      {t(shortcut.hintKey)}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>

        <Card variant="muted" style={[cardStyle, styles.insightCard]}>
          <View style={[styles.iconTile, { backgroundColor: colors.surface }]}>
            <Sparkles size={20} color={colors.gold} />
          </View>
          <View style={{ flex: 1, gap: spacing.xs }}>
            <Text style={[typography.h3, { color: colors.text }]}>{t("ui.keep-your-workspace-sharp")}</Text>
            <Text style={[typography.small, { color: colors.textSecondary }]}>
              {t("ui.fresh-photos-clear-pricing-and")}
            </Text>
            <Button label={t("ui.open-insights")} size="sm" variant="secondary" onPress={() => router.push('/provider/insights')} />
          </View>
        </Card>
      </View>
    </Screen>
  );
}

function formatCount(value: number | null): string {
  return value === null ? '—' : String(value);
}

function Metric({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  const { colors, spacing, borderWidth } = useTheme();
  return (
    <View
      style={[
        styles.metric,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderWidth: borderWidth.thin,
          borderRadius: radius.lg,
          gap: spacing.xs,
        },
        elevation.subtle,
      ]}
    >
      <View style={styles.inline}>
        <Text style={[typography.caption, { color: colors.textMuted, flex: 1 }]} numberOfLines={1}>
          {label}
        </Text>
        <View style={[styles.metricIcon, { backgroundColor: colors.primarySoft }]}>{icon}</View>
      </View>
      <Text style={[typography.metric, { color: colors.primaryDark }]} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

function NamedCountRow({ label, value, count, unit }: { label: string; value?: string; count?: number | null; unit: string }) {
  const { t } = useI18n();
  const { colors, typography, spacing } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm }}>
      <Text style={[typography.small, { color: colors.textSecondary }]}>{label}</Text>
      <Text style={[typography.bodyStrong, { color: value ? colors.text : colors.textMuted, flexShrink: 1, textAlign: 'right' }]} numberOfLines={1}>
        {value ? `${value}${count !== null && count !== undefined ? ` · ${count} ${unit}` : ''}` : t("providerCard.noRating")}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: spacing.lg, paddingTop: spacing.xl, gap: spacing.xl },
  cardHeading: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  inline: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, flexWrap: 'wrap' },
  iconTile: { width: 44, height: 44, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  iconTileSmall: { width: 32, height: 32, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  priority: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  progressTrack: { height: 8, borderRadius: radius.pill, overflow: 'hidden' },
  progressFill: { height: 8, borderRadius: radius.pill },
  stepRow: { flexDirection: 'row', gap: spacing.sm },
  stepItem: { flex: 1, alignItems: 'center', gap: spacing.xs },
  stepDot: { width: 26, height: 26, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
  alert: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  metric: { flexGrow: 1, flexBasis: '47%', minWidth: 0, padding: spacing.md },
  metricIcon: { width: 28, height: 28, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  barTrack: { height: 6, borderRadius: radius.pill, overflow: 'hidden' },
  barFill: { height: 6, borderRadius: radius.pill },
  divider: { height: 1 },
  shortcutGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  shortcut: {
    flexBasis: '48%',
    flexGrow: 1,
    minWidth: 0,
    borderRadius: radius.lg,
    borderWidth: borderWidth.thin,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  shortcutIcon: { width: 36, height: 36, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center' },
  insightCard: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  pressed: { opacity: 0.86 },
});
