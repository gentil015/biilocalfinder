import { useI18n, type TranslationKey } from '@/src/i18n';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/src/components/ui/Typography';
import { AppScreenHeader } from '@/src/components/ui/AppScreenHeader';
import { Avatar, Badge } from '@/src/components/ui/Badges';
import { Button } from '@/src/components/ui/Button';
import { RoleGuardLoading } from '@/src/components/layout/RoleGuardLoading';
import { Card, SectionHeader } from '@/src/components/ui/Card';
import { Chip } from '@/src/components/ui/Chip';
import { Input } from '@/src/components/ui/Input';
import { Notice, type NoticeTone } from '@/src/components/ui/Notice';
import { Press } from '@/src/components/ui/Press';
import { SearchBar } from '@/src/components/ui/SearchBar';
import { Screen } from '@/src/components/ui/Screen';
import { Skeleton } from '@/src/components/ui/Skeleton';
import { ErrorState } from '@/src/components/ui/States';
import {
  REPORT_CATEGORIES,
  parityCustomerApi,
  type ReportCategory,
  type TrustReport,
} from '@/src/services/api/endpoints/parity-customer';
import { toApiError } from '@/src/services/api/errors';
import { useProvider } from '@/src/hooks/queries';
import { discoveryApi } from '@/src/services/api/endpoints/discovery';
import { useRoleGuard } from '@/src/hooks/useRoleGuard';
import { useTheme } from '@/src/theme/ThemeProvider';
import { spacing, typography } from '@/src/theme/metrics';
import { formatBusinessName, formatDate, humanize } from '@/src/utils/format';

type ReportRow = {
  id: string;
  title: string;
  details?: string | null;
  meta: string;
  status: string;
  createdAt: string;
  resolution?: string | null;
};

function statusTone(status: string): 'neutral' | 'success' | 'warning' | 'danger' {
  if (status === 'RESOLVED' || status === 'DISMISSED') return 'success';
  if (status === 'ESCALATED') return 'danger';
  return 'warning';
}

function asRow(report: TrustReport, t: ReturnType<typeof useI18n>['t']): ReportRow {
  return {
    id: report.id,
    title: t(`report.${report.category}` as TranslationKey),
    details: report.description,
    meta: t('reports.providerMeta', {
      name: [report.reportedUser?.firstName, report.reportedUser?.lastName].filter(Boolean).join(' ') || t('reports.reportedProvider'),
    }),
    status: report.status,
    createdAt: report.createdAt,
    resolution: report.resolution,
  };
}

export default function ReportsScreen() {
  const { t } = useI18n();
  const { ready } = useRoleGuard(['CLIENT', 'PROVIDER']);
  const params = useLocalSearchParams<{ providerId?: string }>();
  const queryClient = useQueryClient();
  const { colors } = useTheme();
  const [chosen, setChosen] = useState<{ id: string; name?: string } | null>(params.providerId ? { id: params.providerId } : null);
  const [query, setQuery] = useState('');
  const [asked, setAsked] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setAsked(query.trim()), 350);
    return () => clearTimeout(timer);
  }, [query]);
  const found = useQuery({
    queryKey: ['reports', 'who', asked],
    queryFn: () => discoveryApi.searchProviders({ q: asked, limit: 6 }),
    enabled: asked.length >= 2 && !chosen,
  });
  const profile = useProvider(chosen && !chosen.name ? chosen.id : undefined);
  const [category, setCategory] = useState<ReportCategory | null>(null);
  const [description, setDescription] = useState('');
  const [notice, setNotice] = useState<{ message: string; tone: NoticeTone } | null>(null);
  const reports = useQuery({ queryKey: ['reports', 'mine'], queryFn: () => parityCustomerApi.myReports() });
  const trustReports = useQuery({ queryKey: ['reports', 'trust', 'mine'], queryFn: () => parityCustomerApi.myTrustReports() });

  const create = useMutation({
    mutationFn: () =>
      parityCustomerApi.reportProvider(chosen!.id, {
        category: category!,
        description: description.trim(),
      }),
    onSuccess: async () => {
      setChosen(null);
      setCategory(null);
      setQuery('');
      setDescription('');
      setNotice({ message: t('report.sent'), tone: 'success' });
      await queryClient.invalidateQueries({ queryKey: ['reports'] });
    },
    onError: (error) => setNotice({ message: toApiError(error).message, tone: 'error' }),
  });

  const submit = () => {
    if (!chosen) {
      setNotice({ message: t('report.choose'), tone: 'error' });
      return;
    }
    if (!category) {
      setNotice({ message: t('promise.choose'), tone: 'error' });
      return;
    }
    if (description.trim().length < 20) {
      setNotice({ message: t('report.write'), tone: 'error' });
      return;
    }
    setNotice(null);
    create.mutate();
  };

  const categoryName = (category: string) =>
    (REPORT_CATEGORIES as readonly string[]).includes(category) ? t(`report.${category}` as TranslationKey) : humanize(category);
  const rows: ReportRow[] = [
    ...(reports.data ?? []).map((report) => ({
      id: report.id,
      title: report.reason || categoryName(report.category),
      details: report.details,
      meta: categoryName(report.category),
      status: report.status,
      createdAt: report.createdAt,
      resolution: report.resolution,
    })),
    ...(trustReports.data ?? []).map((report) => asRow(report, t)),
  ];

  if (!ready) return <RoleGuardLoading />;

  return (
    <Screen contentStyle={{ gap: spacing.lg }}>
      <AppScreenHeader
        title={t("ui.my-reports")}
        subtitle={t('report.private')}
      />
      <Notice message={notice?.message ?? null} tone={notice?.tone} />

      <Card>
        <SectionHeader title={t("ui.report-a-provider")} />
        <Text style={[typography.bodyStrong, { color: colors.text }]}>{t('report.who')}</Text>
        {chosen ? (
          <View style={styles.person}>
            <Text style={[typography.bodyStrong, { color: colors.text, flex: 1 }]}>
              {formatBusinessName(chosen.name ?? profile.data?.businessName) || '…'}
            </Text>
            <Button label={t('setup.change')} variant="ghost" size="sm" onPress={() => setChosen(null)} />
          </View>
        ) : (
          <>
            <SearchBar outlined value={query} onChangeText={setQuery} placeholder={t('report.search')} />
            {asked.length >= 2 && found.isFetching ? <Skeleton height={48} /> : null}
            {found.data?.items.map((provider) => (
              <Press
                key={provider.id}
                accessibilityRole="button"
                accessibilityLabel={provider.businessName}
                onPress={() => setChosen({ id: provider.id, name: provider.businessName })}
                style={styles.person}
              >
                <Avatar uri={provider.logoUrl ?? provider.avatarUrl} name={provider.businessName} size={40} />
                <Text style={[typography.body, { color: colors.text, flex: 1 }]}>{formatBusinessName(provider.businessName)}</Text>
              </Press>
            ))}
            {found.data && !found.data.items.length && !found.isFetching ? (
              <Text style={[typography.small, { color: colors.textSecondary }]}>{t('report.nobody')}</Text>
            ) : null}
          </>
        )}
        <Text style={[typography.bodyStrong, { color: colors.text }]}>{t('report.what')}</Text>
        <View style={styles.categories}>
          {REPORT_CATEGORIES.map((option) => (
            <Chip
              key={option}
              onCard
              label={t(`report.${option}`)}
              selected={category === option}
              onPress={() => setCategory(option)}
            />
          ))}
        </View>
        <Input
          label={t('core.tellUs')}
          value={description}
          onChangeText={setDescription}
          multiline
          numberOfLines={5}
          hint={description.trim().length < 20 ? t('report.write') : undefined}
        />
        <Button label={t("ui.submit-report")} onPress={submit} loading={create.isPending} fullWidth />
      </Card>

      <View style={{ gap: spacing.sm }}>
        <SectionHeader title={t('report.list')} />
        {reports.isError || trustReports.isError ? (
          <ErrorState
            message={t("ui.your-reports-could-not-be")}
            onRetry={() => {
              if (reports.isError) void reports.refetch();
              if (trustReports.isError) void trustReports.refetch();
            }}
          />
        ) : reports.isPending || trustReports.isPending ? (
          <View style={{ gap: spacing.sm }}>
            <Skeleton height={88} />
            <Skeleton height={88} />
          </View>
        ) : rows.length ? (
          rows.map((row) => (
            <Card key={row.id} variant="elevated">
              <View style={styles.row}>
                <Text style={[typography.bodyStrong, { color: colors.text, flex: 1 }]}>{row.title}</Text>
                <Badge label={humanize(row.status)} tone={statusTone(row.status)} />
              </View>
              <Text style={[typography.caption, { color: colors.textMuted }]}>{row.meta}</Text>
              <Text style={[typography.caption, { color: colors.textMuted }]}>{formatDate(row.createdAt)}</Text>
              {row.details ? <Text style={[typography.small, { color: colors.textSecondary }]}>{row.details}</Text> : null}
              {row.resolution ? (
                <View style={[styles.resolution, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}>
                  <Text style={[typography.caption, { color: colors.textMuted }]}>{t("ui.outcome")}</Text>
                  <Text style={[typography.small, { color: colors.text }]}>{row.resolution}</Text>
                </View>
              ) : null}
            </Card>
          ))
        ) : (
          <Text style={[typography.body, { color: colors.textSecondary }]}>{t('report.none')}</Text>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  person: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 },
  categories: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
  resolution: { borderWidth: 1, borderRadius: 12, padding: 12, gap: 4 },
});
