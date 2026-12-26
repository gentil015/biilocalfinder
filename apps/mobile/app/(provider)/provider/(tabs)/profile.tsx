import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  BarChart3,
  Briefcase,
  Building2,
  CalendarClock,
  CircleHelp,
  CreditCard,
  Eye,
  FileText,
  GraduationCap,
  Images,
  LogOut,
  MapPin,
  Settings2,
  ShieldCheck,
  Star,
  UserRound,
} from '@/src/components/icons';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/src/components/ui/Typography';
import { z } from 'zod';
import { Avatar } from '@/src/components/ui/Badges';
import { Button } from '@/src/components/ui/Button';
import { Card, SectionHeader } from '@/src/components/ui/Card';
import { FormInput } from '@/src/components/ui/FormInput';
import { MenuRow } from '@/src/components/ui/MenuRow';
import { Notice } from '@/src/components/ui/Notice';
import { Screen } from '@/src/components/ui/Screen';
import { ErrorState } from '@/src/components/ui/States';
import { ConfirmDialog } from '@/src/components/ui/ConfirmDialog';
import { queryKeys, useProviderProfile } from '@/src/hooks/queries';
import { useStatusLabels } from '@/src/i18n/status';
import { useI18n } from '@/src/i18n';
import { filesApi } from '@/src/services/api/endpoints/files';
import { providerApi } from '@/src/services/api/endpoints/provider';
import { toApiError } from '@/src/services/api/errors';
import { useAppStore } from '@/src/stores/app.store';
import { useAuthStore } from '@/src/stores/auth.store';
import { useTheme } from '@/src/theme/ThemeProvider';
import { radius, spacing } from '@/src/theme/metrics';
import { providerProfileFormSchema } from '@/src/utils/validation';
import type { VerificationStatus } from '@/src/types/api';

type Values = z.infer<typeof providerProfileFormSchema>;

export default function ProviderProfileScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { t } = useI18n();
  const statusLabels = useStatusLabels();
  const { colors, typography } = useTheme();
  const user = useAuthStore((state) => state.user);
  const signOut = useAuthStore((state) => state.signOut);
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
  const iconColor = colors.primaryDark;
  const name = profile.data?.businessName ?? user?.firstName ?? t("ui.your-business");

  return (
    <Screen contentStyle={styles.page}>
      <View style={styles.identityRow}>
        <Avatar uri={logoUrl || profile.data?.avatarUrl} name={name} size={60} />
        <View style={styles.identity}>
          <Text accessibilityRole="header" style={[typography.h2, { color: colors.text }]} numberOfLines={2}>{name}</Text>
          <Text style={[typography.small, { color: colors.textMuted }]} numberOfLines={1}>{user?.email}</Text>
        </View>
        {!editing && profile.data ? (
          <Button label={t('core.edit')} variant="secondary" size="sm" onPress={() => setEditing(true)} />
        ) : null}
      </View>

      {notice ? <Notice message={notice} tone={noticeTone} /> : null}
      {profile.isError ? (
        <ErrorState message={t("ui.profile-could-not-be-loaded")} onRetry={() => void profile.refetch()} />
      ) : null}

      {editing ? (
        <Card variant="elevated">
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

      {profile.data && profile.data.onboardingStep !== 'COMPLETED' ? (
        <Button label={t(profile.data.onboardingStep === 'VERIFICATION' ? 'core.reviewWaiting' : 'core.finishProfile')} onPress={() => router.push('/provider/onboarding')} fullWidth />
      ) : null}

      <Card style={styles.menuGroup}>
        {profile.data?.id ? (
          <MenuRow
            icon={<Eye size={18} color={iconColor} />}
            label={t('core.whatClientsSee')}
            onPress={() => router.push({ pathname: '/provider/[id]', params: { id: profile.data!.id } })}
          />
        ) : null}
        <MenuRow icon={<Images size={18} color={iconColor} />} label={t('core.photosWork')} onPress={() => router.push('/provider/portfolio')} />
        <MenuRow icon={<CalendarClock size={18} color={iconColor} />} label={t('core.workingHours')} onPress={() => router.push('/availability')} />
        <MenuRow icon={<MapPin size={18} color={iconColor} />} label={t('core.whereIWork')} onPress={() => router.push('/provider/service-areas')} />
        <MenuRow icon={<ShieldCheck size={18} color={iconColor} />} label={t('core.getVerified')} value={statusLabels.verification(verificationStatus)} onPress={() => router.push('/verification')} />
        <MenuRow icon={<Star size={18} color={iconColor} />} label={t('core.reviews')} onPress={() => router.push('/reviews')} />
        <MenuRow icon={<Briefcase size={18} color={iconColor} />} label={t('core.workExperience')} onPress={() => router.push('/provider/experience')} />
        <MenuRow icon={<GraduationCap size={18} color={iconColor} />} label={t('core.education')} onPress={() => router.push('/provider/education')} />
      </Card>

      <Card style={styles.menuGroup}>
        <MenuRow icon={<CreditCard size={18} color={iconColor} />} label={t('core.planBilling')} onPress={() => router.push('/provider/subscription')} />
        <MenuRow icon={<BarChart3 size={18} color={iconColor} />} label={t('core.moreClients')} onPress={() => router.push('/provider/insights')} />
        <MenuRow icon={<Building2 size={18} color={iconColor} />} label={t('core.teamBusinesses')} onPress={() => router.push('/workspaces')} />
        <MenuRow icon={<FileText size={18} color={iconColor} />} label={t('core.jobProblems')} onPress={() => router.push('/disputes')} />
        <MenuRow icon={<CircleHelp size={18} color={iconColor} />} label={t('core.help')} onPress={() => router.push('/assistant')} />
        <MenuRow icon={<Settings2 size={18} color={iconColor} />} label={t('core.settings')} onPress={() => router.push('/account')} />
      </Card>

      <Card style={styles.menuGroup}>
        <MenuRow
          icon={<UserRound size={18} color={iconColor} />}
          label={t('core.toCustomer')}
          onPress={async () => {
            await useAppStore.getState().setActiveExperience('customer');
            router.replace('/home');
          }}
        />
        <MenuRow icon={<LogOut size={18} color={colors.danger} />} label={t('core.signOut')} destructive onPress={() => setConfirmSignOut(true)} />
      </Card>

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
  page: { gap: spacing.lg, paddingBottom: spacing.xxxl },
  identityRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  identity: { flex: 1, gap: spacing.xs, minWidth: 0 },
  form: { gap: spacing.md },
  actions: { gap: spacing.sm },
  logoPanel: { gap: spacing.md, padding: spacing.md, borderWidth: 1, borderRadius: radius.md },
  logoActions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  menuGroup: { gap: 0, paddingVertical: spacing.xs },
});
