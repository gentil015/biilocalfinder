import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, StyleSheet, View } from 'react-native';
import { Pencil, Plus, Trash2 } from '@/src/components/icons';
import { PortfolioCard } from '@/src/components/domain/PortfolioGallery';
import { PortfolioEditor } from '@/src/components/domain/PortfolioEditor';
import { TradeTile } from '@/src/components/domain/TradeTile';
import { AppScreenHeader } from '@/src/components/ui/AppScreenHeader';
import { Button } from '@/src/components/ui/Button';
import { ConfirmDialog } from '@/src/components/ui/ConfirmDialog';
import { IconButton } from '@/src/components/ui/IconButton';
import { Notice } from '@/src/components/ui/Notice';
import { Press } from '@/src/components/ui/Press';
import { Screen } from '@/src/components/ui/Screen';
import { Skeleton } from '@/src/components/ui/Skeleton';
import { ErrorState } from '@/src/components/ui/States';
import { Text } from '@/src/components/ui/Typography';
import { queryKeys, useSubscriptionUsage } from '@/src/hooks/queries';
import { useI18n } from '@/src/i18n';
import { parityProviderApi } from '@/src/services/api/endpoints/parity-provider';
import { toApiError } from '@/src/services/api/errors';
import { useTheme } from '@/src/theme/ThemeProvider';
import { radius, spacing, typography } from '@/src/theme/metrics';
import { hasWork, type PortfolioProject } from '@/src/utils/portfolio';

const PORTFOLIOS_KEY = ['provider', 'parity', 'portfolios'] as const;
const STYLES_KEY = ['provider', 'parity', 'portfolio-styles'] as const;

export default function ProviderPortfolioScreen() {
  const { t } = useI18n();
  const { colors } = useTheme();
  const router = useRouter();
  const queryClient = useQueryClient();
  const portfolios = useQuery({ queryKey: PORTFOLIOS_KEY, queryFn: () => parityProviderApi.portfolios() });
  const trades = useQuery({ queryKey: STYLES_KEY, queryFn: () => parityProviderApi.portfolioStyles() });
  const usage = useSubscriptionUsage();
  const [editing, setEditing] = useState<{ project: PortfolioProject | null; serviceId: string } | null>(null);
  const [deleting, setDeleting] = useState<PortfolioProject | null>(null);

  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: PORTFOLIOS_KEY }),
      queryClient.invalidateQueries({ queryKey: STYLES_KEY }),
      queryClient.invalidateQueries({ queryKey: queryKeys.subscriptionUsage }),
    ]);
  const remove = useMutation({
    mutationFn: (id: string) => parityProviderApi.deletePortfolio(id),
    onSuccess: refresh,
    onSettled: () => setDeleting(null),
  });

  const projects = portfolios.data ?? [];
  const services = trades.data?.services ?? [];
  const ready = portfolios.data && trades.data;
  const room = { images: usage.data?.remainingPortfolioImageSlots ?? null, videos: usage.data?.remainingPortfolioVideoSlots ?? (usage.data ? null : 0) };

  // One idea for each trade that has nothing to show yet.
  const shown = new Set(projects.filter(hasWork).map((project) => project.service?.id));
  const done = new Set(services.filter((service) => shown.has(service.serviceId)).map((service) => service.category));
  const ideas = [...new Map(services.filter((service) => !done.has(service.category)).map((service) => [service.category, service])).values()];

  const saves = projects.reduce((sum, { images }) => images.reduce((count, image) => count + (image._count?.savedBy ?? 0), sum), 0);

  const add = (serviceId = services.length === 1 ? services[0].serviceId : '') => setEditing({ project: null, serviceId });

  return (
    <Screen
      contentStyle={styles.page}
      refreshControl={<RefreshControl refreshing={portfolios.isRefetching} onRefresh={() => void refresh()} />}
    >
      <AppScreenHeader title={t('core.photosWork')} subtitle={t(projects.length ? 'work.asClients' : 'work.why')} />

      {portfolios.isError || trades.isError ? (
        <ErrorState message={t('work.loadFailed')} onRetry={() => void refresh()} />
      ) : !ready ? (
        <View style={styles.list}>
          <Skeleton height={96} />
          <Skeleton height={260} />
        </View>
      ) : (
        <>
          {projects.length > 0 || ideas.length === 0 ? (
            <Button label={t('work.showJob')} icon={<Plus size={18} color={colors.textOnPrimary} />} onPress={() => add()} fullWidth />
          ) : null}
          {projects.some((project) => project.images.length > 0) ? (
            <Notice message={[t('ideas.forProviders'), saves > 0 ? t('ideas.saves', { count: saves }) : ''].filter(Boolean).join(' ')} />
          ) : null}
          {remove.isError ? <Notice message={toApiError(remove.error).message} tone="error" /> : null}

          {ideas.length > 0 ? (
            <View style={styles.list}>
              <Text accessibilityRole="header" style={[typography.h2, { color: colors.text }]}>{t(projects.length ? 'work.notShown' : 'work.start')}</Text>
              {ideas.map((idea) => (
                <Press key={idea.category} accessibilityRole="button" accessibilityLabel={idea.category} onPress={() => add(idea.serviceId)} style={[styles.idea, { backgroundColor: colors.surface }]}>
                  <TradeTile of={[idea.category]} size={60} />
                  <View style={styles.fill}>
                    <Text style={[typography.h3, { color: colors.text }]}>{idea.category}</Text>
                    <Text style={[typography.small, { color: colors.textSecondary }]}>{t(`work.hint.${idea.style}`)}</Text>
                  </View>
                  <Plus size={22} color={colors.primaryDark} />
                </Press>
              ))}
            </View>
          ) : null}

          {projects.map((project) => (
            <PortfolioCard
              key={project.id}
              project={project}
              actions={
                <View style={styles.actions}>
                  <View style={styles.fill}>
                    <Button
                      label={t(hasWork(project) ? 'work.editJob' : 'requests.simple.addPhotos')}
                      variant="secondary"
                      size="sm"
                      icon={<Pencil size={16} color={colors.text} />}
                      onPress={() => setEditing({ project, serviceId: '' })}
                    />
                  </View>
                  <IconButton icon={<Trash2 size={18} />} label={`${t('common.delete')}: ${project.title}`} variant="ghost" tone="danger" onPress={() => setDeleting(project)} />
                </View>
              }
            />
          ))}

          {room.images !== null ? (
            <Text style={[typography.small, styles.middle, { color: colors.textMuted }]}>{t('work.roomLeft')}: {room.images}</Text>
          ) : null}
        </>
      )}

      {editing && trades.data ? (
        <PortfolioEditor
          project={editing.project}
          serviceId={editing.serviceId}
          styles={trades.data}
          room={room}
          onPlans={() => {
            setEditing(null);
            router.push('/provider/subscription');
          }}
          onClose={(changed) => {
            setEditing(null);
            if (changed) void refresh();
          }}
        />
      ) : null}
      <ConfirmDialog
        visible={Boolean(deleting)}
        title={`${t('common.delete')}: ${deleting?.title ?? ''}`}
        message={t('work.deleteBody')}
        confirmLabel={t('common.delete')}
        destructive
        loading={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
        onCancel={() => setDeleting(null)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { gap: spacing.lg, paddingBottom: spacing.xxl },
  list: { gap: spacing.md },
  fill: { flex: 1 },
  middle: { textAlign: 'center' },
  idea: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, padding: spacing.lg, borderRadius: radius.xl },
  actions: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingTop: spacing.xs },
});
