import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  BarChart3,
  Bell,
  Briefcase,
  Building2,
  CalendarClock,
  ClipboardList,
  CreditCard,
  GraduationCap,
  Images,
  LogOut,
  MapPin,
  Pencil,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Star,
  UserRound,
  Wrench,
} from '@/src/components/icons';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/src/components/ui/Typography';
import { z } from 'zod';
import { Avatar, Badge, VerificationBadge } from '@/src/components/ui/Badges';
import { Button } from '@/src/components/ui/Button';
import { Card, SectionHeader } from '@/src/components/ui/Card';
import { FormInput } from '@/src/components/ui/FormInput';
import { HeroIconButton, HeroPill, HeroStat, HeroStats, ProviderHero } from '@/src/components/layout/ProviderHero';
import { MenuRow } from '@/src/components/ui/MenuRow';
import { Notice } from '@/src/components/ui/Notice';
import { Screen } from '@/src/components/ui/Screen';
import { ProfileSkeleton } from '@/src/components/ui/Skeleton';
import { ErrorState, LoadingState } from '@/src/components/ui/States';
import { ConfirmDialog } from '@/src/components/ui/ConfirmDialog';
import { queryKeys, useAuthWorkspaces, useProviderProfile } from '@/src/hooks/queries';
import { useStatusLabels } from '@/src/i18n/status';
import { useI18n } from '@/src/i18n';
import { filesApi } from '@/src/services/api/endpoints/files';
import { providerApi } from '@/src/services/api/endpoints/provider';
import { toApiError } from '@/src/services/api/errors';
import { useAppStore } from '@/src/stores/app.store';
import { useAuthStore } from '@/src/stores/auth.store';
import { useTheme } from '@/src/theme/ThemeProvider';
import { radius, spacing } from '@/src/theme/metrics';
import { humanize, } from '@/src/utils/format';
import { providerProfileFormSchema } from '@/src/utils/validation';
import type { VerificationStatus } from '@/src/types/api';

type Values = z.infer<typeof providerProfileFormSchema>;

function MenuSection({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <View style={{ gap: spacing.sm }}>
      <SectionHeader title={title} subtitle={subtitle} />
      <Card style={styles.menuGroup}>{children}</Card>
    </View>
  );
}

export default function ProviderProfileScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { t } = useI18n();
  const statusLabels = useStatusLabels();
  const { colors, spacing, radius, typography, borderWidth, elevation, hit } = useTheme();
  const user = useAuthStore((state) => state.user);
  const signOut = useAuthStore((state) => state.signOut);
  const workspaces = useAuthWorkspaces();
  const activeWorkspaceId = useAppStore((state) => state.activeWorkspaceId);
  const profile = useProviderProfile();
  const [editing, setEditing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [noticeTone, setNoticeTone] = useState<'success' | 'error'>('success');
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const [logoUrl, setLogoUrl] = useState('');
  const [pickingLogo, setPickingLogo] = useState(false);
  const { control, handleSubmit, reset } = useForm<Values>({
    resolver: zodResolver(providerProfileFormSchema),
    defaultValues: { businessName: '', description: '', phone: '', yearsOfExperience: '', serviceRadiusKm: '' },
  });

  useEffect(() => {
    if (profile.data) {
      reset({
        businessName: profile.data.businessName ?? '',
        description: profile.data.description ?? profile.data.bio ?? '',
        phone: user?.phone ?? '',
        yearsOfExperience: profile.data.yearsOfExperience ? String(profile.data.yearsOfExperience) : '',
        serviceRadiusKm:
          profile.data.serviceRadiusKm !== null && profile.data.serviceRadiusKm !== undefined
            ? String(profile.data.serviceRadiusKm)
            : '',
      });
      setLogoUrl(profile.data.logoUrl ?? '');
    }
  }, [profile.data, reset, user?.phone]);

  const pickLogo = async () => {
    setNotice(null);
    setPickingLogo(true);
    try {
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
      const asset = result.assets?.[0];
      if (result.canceled || !asset) return;
      const uploaded = await filesApi.uploadImage({
        uri: asset.uri,
        name: asset.fileName ?? asset.uri.split('/').pop() ?? 'logo.jpg',
        type: asset.mimeType ?? 'image/jpeg',
      });
      setLogoUrl(uploaded.url);
      setNotice(t('provider.profile.logoUploaded'));
      setNoticeTone('success');
    } catch (error) {
      setNotice(toApiError(error).message);
      setNoticeTone('error');
    } finally {
      setPickingLogo(false);
    }
  };

  const save = useMutation({
    mutationFn: (values: Values) =>
      providerApi.updateProfile({
        businessName: values.businessName,
        description: values.description || undefined,
        phone: values.phone || undefined,
        yearsOfExperience:
          values.yearsOfExperience === '' || values.yearsOfExperience === undefined
            ? undefined
            : Number(values.yearsOfExperience),
        serviceRadiusKm:
          values.serviceRadiusKm === '' || values.serviceRadiusKm === undefined
            ? undefined
            : Number(values.serviceRadiusKm),
        logoUrl,
      }),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.providerProfile }),
        useAuthStore.getState().refreshUser(),
      ]);
      setEditing(false);
      setNotice(t('provider.profile.updated'));
      setNoticeTone('success');
    },
    onError: (error) => {
      setNotice(toApiError(error).message);
      setNoticeTone('error');
    },
  });

  const verificationStatus: VerificationStatus = profile.data?.verificationStatus ?? 'UNVERIFIED';
  const subscriptionStatus = profile.data?.subscriptionStatus;
  const ratingValue = typeof profile.data?.rating === 'number' ? profile.data.rating.toFixed(1) : '—';
  const locationLabel = profile.data?.location?.label ?? profile.data?.location?.city ?? profile.data?.city;
  const iconColor = colors.primaryDark;
  const cardStyle = {
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: borderWidth.thin,
    borderRadius: radius.lg,
  };

  return (
    <Screen padded={false} contentStyle={{ paddingBottom: spacing.xxxl }}>
      <ProviderHero
        eyebrow={t("messaging.providerWorkspace")}
        title={profile.data?.businessName ?? (user?.firstName ? user.firstName : t("ui.your-business"))}
        subtitle={user?.email ?? t("ui.your-business-details-and-account-settings")}
        badges={
          <>
            <VerificationBadge status={verificationStatus} />
            {subscriptionStatus ? (
              <Badge
                label={`${humanize(subscriptionStatus)} plan`}
                tone={subscriptionStatus === 'ACTIVE' || subscriptionStatus === 'TRIALING' ? 'accent' : 'neutral'}
              />
            ) : null}
          </>
        }
        action={
          <HeroIconButton
            icon={<RefreshCw size={19} color={colors.white} />}
            label={t("ui.refresh-profile")}
            disabled={profile.isFetching}
            onPress={() => void Promise.all([profile.refetch(), workspaces.refetch()])}
          />
        }
      >
        <HeroStats>
          <HeroStat value={ratingValue} label={t("ui.rating")} />
          <HeroStat value={profile.data?.reviewCount ?? 0} label={t("ui.reviews")} />
          <HeroStat value={profile.data?.completedJobCount ?? 0} label={t("ui.jobs-done")} />
        </HeroStats>
        <HeroPill
          label={editing ? t("ui.close-editor") : t("ui.edit-profile")}
          icon={<Pencil size={16} color={colors.primaryDark} />}
          onPress={() => setEditing((value) => !value)}
        />
      </ProviderHero>

      <View style={styles.body}>
        {notice ? <Notice message={notice} tone={noticeTone} /> : null}

        {profile.isError ? (
          <ErrorState message={t("ui.profile-could-not-be-loaded")} onRetry={() => void profile.refetch()} />
        ) : profile.isLoading ? (
          <ProfileSkeleton />
        ) : (
          <Card variant="elevated" style={[cardStyle, elevation.subtle]}>
            <View style={styles.identityRow}>
              <Avatar
                uri={logoUrl || profile.data?.logoUrl || profile.data?.avatarUrl}
                name={profile.data?.businessName ?? user?.firstName ?? t("provider.requests.eyebrow")}
                size={64}
              />
              <View style={styles.identity}>
                <View style={styles.badges}>
                  <Badge label={t("provider.requests.eyebrow")} tone="accent" />
                  {subscriptionStatus === 'ACTIVE' || subscriptionStatus === 'TRIALING' ? (
                    <Badge label={t("ui.subscribed")} tone="success" />
                  ) : null}
                </View>
                <Text style={[typography.h2, { color: colors.text }]} numberOfLines={2}>
                  {profile.data?.businessName ?? t("ui.your-business-2")}
                </Text>
                <Text style={[typography.small, { color: colors.textMuted }]} numberOfLines={1}>
                  {user?.email}
                </Text>
                {locationLabel ? (
                  <View style={styles.inline}>
                    <MapPin size={14} color={colors.textMuted} />
                    <Text style={[typography.caption, { color: colors.textMuted }]} numberOfLines={1}>
                      {locationLabel}
                    </Text>
                  </View>
                ) : null}
              </View>
            </View>
            <Text style={[typography.small, { color: colors.textSecondary }]} numberOfLines={4}>
              {profile.data?.description ?? profile.data?.bio ?? t("ui.no-business-description-added-yet")}
            </Text>
          </Card>
        )}

        {workspaces.data && workspaces.data.length > 1 ? (
          <Card style={cardStyle}>
            <SectionHeader title={t("ui.active-workspace")} subtitle={t("ui.switch-between-the-workspaces-you")} />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
              {workspaces.data.map((workspace) => {
                const active = workspace.id === activeWorkspaceId;
                return (
                  <Pressable
                    key={workspace.id}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    onPress={() => void useAuthStore.getState().selectWorkspace(workspace.id)}
                    style={{
                      backgroundColor: active ? colors.primary : colors.surfaceAlt,
                      borderColor: active ? colors.primary : colors.border,
                      borderRadius: radius.pill,
                      borderWidth: borderWidth.thin,
                      minHeight: hit.min,
                      paddingHorizontal: spacing.md,
                      paddingVertical: spacing.sm,
                    }}
                  >
                    <Text style={[typography.caption, { color: active ? colors.textOnPrimary : colors.text }]}>
                      {workspace.name}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </Card>
        ) : null}

        <Card style={cardStyle}>
          <SectionHeader title={t("ui.subscription")} subtitle={t("ui.plan-capacity-and-payment-history")} />
          {profile.isLoading ? (
            <LoadingState label={t("ui.loading-subscription-status")} />
          ) : profile.isError ? (
            <Notice message={t("ui.subscription-status-could-not-be")} tone="error" />
          ) : (
            <View style={{ gap: spacing.sm }}>
              <View style={styles.inline}>
                <CreditCard size={18} color={iconColor} />
                <Badge
                  label={humanize(subscriptionStatus ?? 'INACTIVE')}
                  tone={subscriptionStatus === 'ACTIVE' || subscriptionStatus === 'TRIALING' ? 'success' : 'neutral'}
                />
              </View>
              <Text style={[typography.caption, { color: colors.textMuted }]}>
                {t("ui.manage-your-plan-service-capacity")}
              </Text>
              <Button
                label={t("ui.manage-subscription")}
                variant="secondary"
                size="sm"
                onPress={() => router.push('/provider/subscription')}
                fullWidth
              />
            </View>
          )}
        </Card>

        {editing ? (
          <Card variant="elevated" style={[cardStyle, elevation.subtle]}>
            <SectionHeader title={t("ui.edit-business-profile")} subtitle={t("ui.keep-your-details-accurate-for")} />
            <View style={styles.form}>
              <View style={[styles.logoPanel, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}>
                <View style={styles.identityRow}>
                  <Avatar uri={logoUrl} name={profile.data?.businessName ?? user?.firstName ?? t("provider.requests.eyebrow")} size={52} />
                  <View style={{ flex: 1, gap: spacing.xs }}>
                    <Text style={[typography.bodyStrong, { color: colors.text }]}>{t("ui.business-logo")}</Text>
                    <Text style={[typography.caption, { color: colors.textMuted }]}>
                      {logoUrl ? t("ui.a-new-logo-is-ready-to-save") : t("ui.upload-a-logo-clients-will-see-on-your-profi")}
                    </Text>
                  </View>
                </View>
                <View style={styles.logoActions}>
                  <Button label={t("ui.change-logo")} variant="secondary" loading={pickingLogo} onPress={() => void pickLogo()} />
                  {logoUrl ? <Button label={t("ui.remove-logo")} variant="ghost" onPress={() => setLogoUrl('')} /> : null}
                </View>
              </View>
              <FormInput label={t("ui.business-name")} control={control} name="businessName" />
              <FormInput label={t("provider.services.descriptionLabel")} control={control} name="description" multiline numberOfLines={4} />
              <FormInput label={t("ui.phone")} control={control} name="phone" keyboardType="phone-pad" />
              <FormInput label={t("ui.years-of-experience")} control={control} name="yearsOfExperience" keyboardType="numeric" />
              <FormInput label={t("ui.service-radius-km")} control={control} name="serviceRadiusKm" keyboardType="numeric" />
              <View style={styles.actions}>
                <Button label={t("ui.save")} onPress={handleSubmit((values) => save.mutate(values))} loading={save.isPending} fullWidth />
                <Button label={t("messaging.cancel")} variant="secondary" onPress={() => setEditing(false)} fullWidth />
              </View>
            </View>
          </Card>
        ) : null}

        <MenuSection title={t("ui.business-setup")} subtitle={t("ui.services-portfolio-and-everything-clients")}>
          <MenuRow
            icon={<ClipboardList size={18} color={iconColor} />}
            label={profile.data?.onboardingStep === 'COMPLETED' ? t("ui.onboarding-complete-2") : t("ui.continue-onboarding")}
            value={profile.data?.onboardingStep ? humanize(profile.data.onboardingStep) : undefined}
            onPress={() => router.push('/provider/onboarding')}
          />
          <MenuRow icon={<Wrench size={18} color={iconColor} />} label={t("provider.services.title")} onPress={() => router.push('/provider/services')} />
          <MenuRow icon={<BarChart3 size={18} color={iconColor} />} label={t("ui.insights-profile-strength")} onPress={() => router.push('/provider/insights')} />
          <MenuRow icon={<MapPin size={18} color={iconColor} />} label={t("ui.service-areas")} onPress={() => router.push('/provider/service-areas')} />
          <MenuRow icon={<Images size={18} color={iconColor} />} label={t("ui.portfolio")} onPress={() => router.push('/provider/portfolio')} />
          <MenuRow icon={<Briefcase size={18} color={iconColor} />} label={t("ui.experience")} onPress={() => router.push('/provider/experience')} />
          <MenuRow icon={<GraduationCap size={18} color={iconColor} />} label={t("ui.education")} onPress={() => router.push('/provider/education')} />
        </MenuSection>

        <MenuSection title={t("ui.trust-availability")} subtitle={t("ui.verification-working-hours-and-reputation")}>
          <MenuRow
            icon={<ShieldCheck size={18} color={iconColor} />}
            label={t("ui.verification")}
            value={statusLabels.verification(verificationStatus)}
            onPress={() => router.push('/verification')}
          />
          <MenuRow icon={<CalendarClock size={18} color={iconColor} />} label={t("ui.availability-hours")} onPress={() => router.push('/availability')} />
          <MenuRow icon={<Star size={18} color={iconColor} />} label={t("ui.reviews-responses")} onPress={() => router.push('/reviews')} />
        </MenuSection>

        <MenuSection title={t("notifications.account")} subtitle={t("ui.notifications-workspaces-and-experience")}>
          <MenuRow icon={<Bell size={18} color={iconColor} />} label={t('notifications.title')} onPress={() => router.push('/notifications')} />
          <MenuRow icon={<Smartphone size={18} color={iconColor} />} label={t('notifications.phoneSetupTitle')} onPress={() => router.push('/notifications?tab=preferences')} />
          <MenuRow icon={<Building2 size={18} color={iconColor} />} label={t("ui.workspaces")} onPress={() => router.push('/workspaces')} />
          <MenuRow
            icon={<UserRound size={18} color={iconColor} />}
            label={t("ui.switch-to-customer-mode")}
            onPress={async () => {
              await useAppStore.getState().setActiveExperience('customer');
              router.replace('/home');
            }}
          />
        </MenuSection>

        <Button label={t("ui.sign-out")} variant="danger" icon={<LogOut size={16} />} onPress={() => setConfirmSignOut(true)} fullWidth />
      </View>

      <ConfirmDialog
        visible={confirmSignOut}
        title={t("ui.sign-out-2")}
        message={t("ui.you-will-need-to-sign-2")}
        confirmLabel={t("ui.sign-out")}
        destructive
        onConfirm={() => {
          setConfirmSignOut(false);
          void signOut();
        }}
        onCancel={() => setConfirmSignOut(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: spacing.lg, paddingTop: spacing.xl, gap: spacing.lg },
  identityRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  identity: { flex: 1, gap: spacing.xs, minWidth: 0 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  inline: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  menuGroup: { gap: 0, paddingVertical: spacing.xs },
  form: { gap: spacing.md },
  logoPanel: { gap: spacing.md, padding: spacing.md, borderRadius: radius.md, borderWidth: 1 },
  logoActions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  actions: { gap: spacing.sm },
});
