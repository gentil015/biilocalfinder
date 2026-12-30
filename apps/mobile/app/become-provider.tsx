import { useI18n, type TranslationKey } from '@/src/i18n';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CircleCheck, CircleX, Clock, ShieldCheck } from '@/src/components/icons';
import { useEffect, useMemo, useState } from 'react';
import { RefreshControl, StyleSheet, View } from 'react-native';
import { Text } from '@/src/components/ui/Typography';
import { RoleGuardLoading } from '@/src/components/layout/RoleGuardLoading';
import { AppScreenHeader } from '@/src/components/ui/AppScreenHeader';
import { Badge } from '@/src/components/ui/Badges';
import { Button } from '@/src/components/ui/Button';
import { Card, SectionHeader } from '@/src/components/ui/Card';
import { Chip } from '@/src/components/ui/Chip';
import { Input } from '@/src/components/ui/Input';
import { Notice, type NoticeTone } from '@/src/components/ui/Notice';
import { Screen } from '@/src/components/ui/Screen';
import { SearchBar } from '@/src/components/ui/SearchBar';
import { Skeleton } from '@/src/components/ui/Skeleton';
import { EmptyState, ErrorState } from '@/src/components/ui/States';
import { useToast } from '@/src/components/ui/Toast';
import { useCategories } from '@/src/hooks/queries';
import {
  parityProviderApi,
  type ParityProviderType,
} from '@/src/services/api/endpoints/parity-provider';
import { toApiError } from '@/src/services/api/errors';
import { useAppStore } from '@/src/stores/app.store';
import { useAuthStore } from '@/src/stores/auth.store';
import { useGuardRedirect, useRoleGuard } from '@/src/hooks/useRoleGuard';
import { useTheme } from '@/src/theme/ThemeProvider';
import { radius, spacing, typography } from '@/src/theme/metrics';
import type { Category } from '@/src/types/api';
import { formatDate, humanize } from '@/src/utils/format';

const APPLICATIONS_KEY = ['provider-applications', 'mine'] as const;
const PROVIDER_TYPES: ParityProviderType[] = ['INDIVIDUAL', 'TEAM', 'BUSINESS', 'AGENCY'];
const STEPS: TranslationKey[] = ['become.step.about', 'become.step.contact', 'become.step.services'];

interface ApplicationForm {
  providerType: ParityProviderType;
  businessName: string;
  description: string;
  phone: string;
  yearsOfExperience: string;
  registrationNumber: string;
  idNumber: string;
  websiteUrl: string;
}

interface LeafCategory {
  slug: string;
  name: string;
  group: string;
}

const EMPTY_FORM: ApplicationForm = {
  providerType: 'INDIVIDUAL',
  businessName: '',
  description: '',
  phone: '',
  yearsOfExperience: '',
  registrationNumber: '',
  idNumber: '',
  websiteUrl: '',
};

function leafCategories(nodes: Category[], parentName?: string): LeafCategory[] {
  const result: LeafCategory[] = [];
  for (const node of nodes) {
    const children = node.children ?? [];
    if (children.length === 0) {
      if (node.slug) result.push({ slug: node.slug, name: node.name, group: parentName ?? '' });
    } else {
      result.push(...leafCategories(children, node.name));
    }
  }
  return result;
}

export default function BecomeProviderScreen() {
  const { t, workName } = useI18n();
  const { ready } = useRoleGuard(['CLIENT', 'PROVIDER']);
  const queryClient = useQueryClient();
  const theme = useTheme();
  const { colors } = theme;
  const { showToast } = useToast();
  const status = useAuthStore((state) => state.status);
  const user = useAuthStore((state) => state.user);
  const applications = useQuery({
    queryKey: APPLICATIONS_KEY,
    queryFn: () => parityProviderApi.myApplications(),
    enabled: status === 'authenticated',
  });
  const categories = useCategories();
  const [form, setForm] = useState<ApplicationForm>(EMPTY_FORM);
  const [selectedCategories, setSelectedCategories] = useState<string[]>([]);
  const [categoryQuery, setCategoryQuery] = useState('');
  const [step, setStep] = useState(0);
  const [notice, setNotice] = useState<{ message: string; tone: NoticeTone } | null>(null);

  // Someone we let through at once goes straight on to setup.
  const [approved, setApproved] = useState(false);
  useGuardRedirect(user?.role === 'PROVIDER' ? (approved ? '/provider/onboarding' : '/provider') : null);

  useEffect(() => {
    if (!user || form.businessName) return;
    const name = `${user.firstName ?? ''} ${user.lastName ?? ''}`.trim();
    if (name) setForm((current) => ({ ...current, businessName: name }));
  }, [user, form.businessName]);

  const submit = useMutation({
    mutationFn: () => {
      const years = form.yearsOfExperience.trim();
      return parityProviderApi.submitApplication({
        providerType: form.providerType,
        businessName: form.businessName.trim(),
        description: form.description.trim() || undefined,
        phone: form.phone.trim() || undefined,
        yearsOfExperience: years ? Number(years) : undefined,
        registrationNumber: form.registrationNumber.trim() || undefined,
        idNumber: form.idNumber.trim() || undefined,
        websiteUrl: form.websiteUrl.trim() || undefined,
        categories: selectedCategories,
      });
    },
    onSuccess: async (sent) => {
      setNotice(null);
      if (sent.status === 'APPROVED') {
        setApproved(true);
        showToast(t('core.youAreProvider'), 'success');
        await useAppStore.getState().setActiveExperience('provider');
        await useAuthStore.getState().refreshUser();
        return;
      }
      await queryClient.invalidateQueries({ queryKey: APPLICATIONS_KEY });
      showToast(t("ui.application-submitted"), 'success');
    },
    onError: (error) => setNotice({ message: toApiError(error).message, tone: 'error' }),
  });

  const update = <K extends keyof ApplicationForm>(key: K, value: ApplicationForm[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
  };

  const toggleCategory = (slug: string) => {
    setSelectedCategories((current) =>
      current.includes(slug) ? current.filter((item) => item !== slug) : [...current, slug].slice(0, 12),
    );
  };

  const yearsValid = () => {
    const years = form.yearsOfExperience.trim();
    return !years || (Number.isInteger(Number(years)) && Number(years) >= 0 && Number(years) <= 60);
  };

  const needsLegal = form.providerType === 'BUSINESS' || form.providerType === 'AGENCY';

  const continueToNext = () => {
    if (step === 0 && form.businessName.trim().length < 2) {
      setNotice({ message: t("ui.enter-the-name-clients-will"), tone: 'warning' });
      return;
    }
    if (step === 1 && !yearsValid()) {
      setNotice({ message: t("ui.years-of-experience-must-be"), tone: 'warning' });
      return;
    }
    if (step === 1 && needsLegal && !form.registrationNumber.trim()) {
      setNotice({ message: t('core.enterRegistration'), tone: 'warning' });
      return;
    }
    setNotice(null);
    setStep((current) => Math.min(current + 1, STEPS.length - 1));
  };

  const onSubmit = () => {
    if (form.businessName.trim().length < 2) {
      setNotice({ message: t("ui.enter-the-name-clients-will"), tone: 'warning' });
      setStep(0);
      return;
    }
    if (!yearsValid()) {
      setNotice({ message: t("ui.years-of-experience-must-be"), tone: 'warning' });
      setStep(1);
      return;
    }
    setNotice(null);
    submit.mutate();
  };

  const leaves = useMemo(() => leafCategories(categories.data ?? []), [categories.data]);
  const grouped = useMemo(() => {
    const needle = categoryQuery.trim().toLowerCase();
    const groups = new Map<string, LeafCategory[]>();
    for (const category of leaves) {
      if (needle && !`${category.name} ${workName(category.name)} ${category.group}`.toLowerCase().includes(needle)) continue;
      const list = groups.get(category.group) ?? [];
      list.push(category);
      groups.set(category.group, list);
    }
    return Array.from(groups.entries());
  }, [leaves, categoryQuery]);

  const pending = applications.data?.find((application) => application.status === 'PENDING');
  const decided = applications.data?.filter((application) => application.status !== 'PENDING') ?? [];

  if (status === 'loading') {
    return (
      <Screen contentStyle={{ gap: spacing.lg }}>
        <Skeleton width="60%" height={28} />
        <Skeleton height={16} />
        <Skeleton height={120} />
      </Screen>
    );
  }

  if (status === 'anonymous' || user?.role !== 'CLIENT') {
    return (
      <Screen contentStyle={{ gap: spacing.lg }}>
        <EmptyState title={t("ui.checking-your-account")} message={t("ui.redirecting-you-to-the-right")} />
      </Screen>
    );
  }

  if (!ready) return <RoleGuardLoading label={t("ui.loading-provider-application")} />;

  return (
    <Screen
      contentStyle={{ gap: theme.spacing.lg, paddingBottom: theme.spacing.xxl }}
      refreshControl={
        <RefreshControl refreshing={applications.isFetching} onRefresh={() => void applications.refetch()} />
      }
    >
      <AppScreenHeader
        back={false}
        large
        eyebrow={t("ui.provider-application")}
        title={t("ui.become-a-provider")}
        subtitle={t("ui.tell-us-what-you-do")}
      />

      {applications.isPending ? (
        <Card variant="muted">
          <Skeleton height={18} />
          <Skeleton width="70%" height={12} />
        </Card>
      ) : null}
      {applications.isError ? (
        <ErrorState
          title={t("ui.applications-unavailable")}
          message={toApiError(applications.error).message}
          onRetry={() => void applications.refetch()}
        />
      ) : null}
      {applications.isSuccess && applications.data.length === 0 ? (
        <EmptyState
          icon={<ShieldCheck size={24} color={colors.primaryDark} />}
          title={t("ui.no-applications-yet")}
          message={t("ui.complete-the-form-below-to")}
        />
      ) : null}

      {pending ? (
        <Card variant="elevated">
          <View style={styles.row}>
            <Clock size={20} color={colors.primaryDark} />
            <View style={{ flex: 1, gap: theme.spacing.xs }}>
              <Text style={[typography.bodyStrong, { color: colors.text }]}>
                {pending.businessName} {t("ui.under-review")}
              </Text>
              <Text style={[typography.caption, { color: colors.textMuted }]}>
                {t("ui.applied-as")} {humanize(pending.providerType)} · {formatDate(pending.createdAt)}
              </Text>
              {pending.decisionNote ? (
                <Text style={[typography.small, { color: colors.textSecondary }]}>{t("ui.note")} {pending.decisionNote}</Text>
              ) : null}
            </View>
            <Badge label={t("ui.pending")} tone="warning" />
          </View>
        </Card>
      ) : null}

      {decided.length ? (
        <View style={{ gap: theme.spacing.sm }}>
          <SectionHeader title={t("ui.previous-applications")} />
          {decided.map((application) => (
            <Card key={application.id} variant="default">
              <View style={styles.row}>
                {application.status === 'APPROVED' ? (
                  <CircleCheck size={18} color={colors.success} />
                ) : (
                  <CircleX size={18} color={colors.danger} />
                )}
                <View style={{ flex: 1, gap: theme.spacing.xs }}>
                  <Text style={[typography.bodyStrong, { color: colors.text }]}>
                    {application.businessName} — {humanize(application.status)}
                  </Text>
                  <Text style={[typography.caption, { color: colors.textMuted }]}>
                    {formatDate(application.createdAt)}
                  </Text>
                  {application.decisionNote ? (
                    <Text style={[typography.small, { color: colors.textSecondary }]}>{application.decisionNote}</Text>
                  ) : null}
                </View>
                <Badge
                  label={humanize(application.status)}
                  tone={application.status === 'APPROVED' ? 'success' : 'danger'}
                />
              </View>
            </Card>
          ))}
        </View>
      ) : null}

      {!pending && applications.isSuccess ? (
        <>
          <View style={{ gap: theme.spacing.sm }}>
            <View style={styles.progressText}>
              <Text style={[typography.eyebrow, { color: colors.primary }]}>{t('become.stepCounter', { step: step + 1, total: STEPS.length })}</Text>
              <Text style={[typography.bodyStrong, { color: colors.text }]}>{t(STEPS[step])}</Text>
            </View>
            <View style={[styles.progressTrack, { backgroundColor: colors.surfaceMuted }]}>
              <View
                style={[
                  styles.progressFill,
                  { backgroundColor: colors.primary, width: `${((step + 1) / STEPS.length) * 100}%` },
                ]}
              />
            </View>
            <View style={styles.chips}>
              {STEPS.map((labelKey, index) => (
                <Chip
                  key={labelKey}
                  label={`${index + 1}. ${t(labelKey)}`}
                  tone="neutral"
                  selected={step === index}
                  disabled={index > step}
                  onPress={() => setStep(index)}
                />
              ))}
            </View>
          </View>

          <Notice message={notice?.message ?? null} tone={notice?.tone ?? 'warning'} />

          {step === 0 ? (
            <Card variant="elevated">
              <View style={{ gap: theme.spacing.md }}>
                <Text style={[typography.h3, { color: colors.text }]}>{t("ui.about-you")}</Text>
                <View style={{ gap: theme.spacing.sm }}>
                  <Text style={[typography.bodyStrong, { color: colors.text }]}>{t("ui.what-kind-of-provider-are")}</Text>
                  <View style={styles.chips}>
                    {PROVIDER_TYPES.map((providerType) => (
                      <Chip
                        key={providerType}
                        label={humanize(providerType)}
                        selected={form.providerType === providerType}
                        onPress={() => update('providerType', providerType)}
                      />
                    ))}
                  </View>
                </View>
                <Input
                  label={form.providerType === 'INDIVIDUAL' ? t("ui.your-name-as-clients-see-it") : t("ui.business-name")}
                  value={form.businessName}
                  onChangeText={(value) => update('businessName', value)}
                />
                <Input
                  label={t("ui.what-do-you-offer")}
                  value={form.description}
                  onChangeText={(value) => update('description', value)}
                  placeholder={t("ui.the-work-you-take-on")}
                  multiline
                  numberOfLines={3}
                />
              </View>
            </Card>
          ) : null}

          {step === 1 ? (
            <Card variant="elevated">
              <View style={{ gap: theme.spacing.md }}>
                <Text style={[typography.h3, { color: colors.text }]}>{t("ui.contact-and-experience")}</Text>
                <Input
                  label={t("ui.phone")}
                  value={form.phone}
                  onChangeText={(value) => update('phone', value)}
                  keyboardType="phone-pad"
                  hint={t("common.optional")}
                />
                <Input
                  label={t("ui.years-of-experience")}
                  value={form.yearsOfExperience}
                  onChangeText={(value) => update('yearsOfExperience', value)}
                  keyboardType="numeric"
                  placeholder="0 to 60"
                />
                <Input
                  label={t("ui.website-or-social-page")}
                  value={form.websiteUrl}
                  onChangeText={(value) => update('websiteUrl', value)}
                  hint={t("common.optional")}
                />
                <Input
                  label={t("ui.national-id-number")}
                  value={form.idNumber}
                  onChangeText={(value) => update('idNumber', value)}
                  hint={t("ui.optional-not-shown-publicly")}
                />
                {needsLegal ? (
                  <Input
                    label={t("ui.business-registration-number")}
                    value={form.registrationNumber}
                    onChangeText={(value) => update('registrationNumber', value)}
                  />
                ) : null}
              </View>
            </Card>
          ) : null}

          {step === 2 ? (
            <Card variant="elevated">
              <View style={{ gap: theme.spacing.md }}>
                <Text style={[typography.h3, { color: colors.text }]}>{t("ui.services-you-want-to-offer")}</Text>
                <Text style={[typography.caption, { color: colors.textMuted }]}>{t("ui.pick-up-to-12-you")}</Text>
                <SearchBar outlined
                  value={categoryQuery}
                  onChangeText={setCategoryQuery}
                  placeholder={t("provider.services.searchPlaceholder")}
                />
                {categories.isError ? (
                  <ErrorState
                    title={t("ui.services-unavailable")}
                    message={toApiError(categories.error).message}
                    onRetry={() => void categories.refetch()}
                  />
                ) : null}
                {categories.isPending ? (
                  <View style={{ gap: theme.spacing.sm }}>
                    <Skeleton height={14} />
                    <Skeleton height={14} />
                  </View>
                ) : null}
                {categories.isSuccess && leaves.length === 0 ? (
                  <EmptyState
                    title={t("ui.no-service-categories")}
                    message={t("ui.categories-are-not-available-right")}
                    actionLabel={t("messaging.retry")}
                    onAction={() => void categories.refetch()}
                  />
                ) : null}
                {grouped.map(([group, items]) => (
                  <View key={group} style={{ gap: theme.spacing.sm }}>
                    <Text style={[typography.caption, { color: colors.textMuted }]}>{group || t('common.other')}</Text>
                    <View style={styles.chips}>
                      {items.map((category) => {
                        const active = selectedCategories.includes(category.slug);
                        return (
                          <Chip
                            key={category.slug}
                            label={workName(category.name)}
                            selected={active}
                            disabled={!active && selectedCategories.length >= 12}
                            onPress={() => toggleCategory(category.slug)}
                          />
                        );
                      })}
                    </View>
                  </View>
                ))}
                {grouped.length === 0 && categories.isSuccess && leaves.length > 0 ? (
                  <EmptyState title={t("catalog.emptySearch")} message={`Nothing matches “${categoryQuery.trim()}”.`} />
                ) : null}
                <Text style={[typography.caption, { color: colors.textMuted }]}>
                  {selectedCategories.length} {t("ui.of-12-selected")}
                </Text>
              </View>
            </Card>
          ) : null}

          {submit.isError ? (
            <ErrorState
              title={t("ui.could-not-submit-application")}
              message={toApiError(submit.error).message}
              onRetry={onSubmit}
            />
          ) : null}

          <View style={styles.actions}>
            {step > 0 ? (
              <Button label={t("common.back")} variant="secondary" onPress={() => { setNotice(null); setStep(step - 1); }} />
            ) : null}
            {step < STEPS.length - 1 ? (
              <Button label={t("language.continue")} onPress={continueToNext} />
            ) : (
              <Button
                label={t("ui.submit-application")}
                onPress={onSubmit}
                loading={submit.isPending}
                disabled={submit.isPending}
                fullWidth
              />
            )}
          </View>

          <Card variant="muted">
            <View style={{ gap: theme.spacing.sm }}>
              <Text style={[typography.h3, { color: colors.text }]}>{t("ui.what-happens-next")}</Text>
              <Text style={[typography.small, { color: colors.textSecondary }]}>{t("ui.an-admin-checks-your-details")}</Text>
              <Text style={[typography.small, { color: colors.textSecondary }]}>{t("ui.on-approval-your-existing-login")}</Text>
              <Text style={[typography.small, { color: colors.textSecondary }]}>{t("ui.you-then-add-services-coverage")}</Text>
            </View>
          </Card>
        </>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  progressText: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  progressTrack: { height: spacing.sm, borderRadius: radius.pill, overflow: 'hidden' },
  progressFill: { height: spacing.sm, borderRadius: radius.pill },
});
