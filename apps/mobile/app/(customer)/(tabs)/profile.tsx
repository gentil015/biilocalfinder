import { useI18n } from '@/src/i18n';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bookmark, Building2, CircleHelp, FileText, Images, Languages, LogOut, MapPin, Settings2, UserCheck, UserPlus, UserRound, BellRing, CalendarHeart, Gift, ShieldCheck, Tag } from '@/src/components/icons';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/src/components/ui/Typography';
import { z } from 'zod';
import { GuestPrompt } from '@/src/components/domain/GuestPrompt';
import { PageHero } from '@/src/components/layout/PageHero';
import { Avatar } from '@/src/components/ui/Badges';
import { Button } from '@/src/components/ui/Button';
import { Card, SectionHeader } from '@/src/components/ui/Card';
import { ConfirmDialog } from '@/src/components/ui/ConfirmDialog';
import { FormInput } from '@/src/components/ui/FormInput';
import { MenuRow } from '@/src/components/ui/MenuRow';
import { Notice, type NoticeTone } from '@/src/components/ui/Notice';
import { Screen } from '@/src/components/ui/Screen';
import { ErrorState } from '@/src/components/ui/States';
import { useToast } from '@/src/components/ui/Toast';
import { toApiError } from '@/src/services/api/errors';
import { clientsApi, usersApi } from '@/src/services/api/endpoints/users';
import { useAppStore } from '@/src/stores/app.store';
import { useAuthStore } from '@/src/stores/auth.store';
import { useTheme } from '@/src/theme/ThemeProvider';
import { spacing } from '@/src/theme/metrics';
import { registerSchema } from '@/src/utils/validation';

const profileSchema = z.object({
  firstName: registerSchema.shape.firstName,
  lastName: registerSchema.shape.lastName,
  phone: z.string().trim().max(30).optional(),
  bio: z.string().max(1000).optional(),
});
type Values = z.infer<typeof profileSchema>;

export default function AccountTab() {
  return useAuthStore((state) => state.status) === 'anonymous' ? <GuestAccount /> : <CustomerProfileScreen />;
}

/** What works without an account: the way in, the language, the area, and offering services. */
function GuestAccount() {
  const { t, localeName } = useI18n();
  const router = useRouter();
  const { colors } = useTheme();
  return (
    <Screen padded={false}>
      <PageHero title={t('core.account')} />
      <View style={styles.body}>
        <GuestPrompt icon={<UserRound size={32} color={colors.text} />} title={t('core.guestAccount')} body={t('core.guestAccountBody')} />
        <Card style={styles.menuGroup}>
          <MenuRow icon={<Languages size={18} color={colors.primaryDark} />} label={`${t('language.title')}: ${localeName}`} onPress={() => router.push('/settings/language')} />
          <MenuRow icon={<MapPin size={18} color={colors.primaryDark} />} label={t('core.myArea')} onPress={() => router.push('/location')} />
          <MenuRow icon={<UserPlus size={18} color={colors.primaryDark} />} label={t('core.offerAction')} onPress={() => router.push({ pathname: '/register', params: { role: 'PROVIDER' } })} />
        </Card>
      </View>
    </Screen>
  );
}

function CustomerProfileScreen() {
  const { t } = useI18n();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const { colors, typography } = useTheme();
  const user = useAuthStore((state) => state.user);
  const signOut = useAuthStore((state) => state.signOut);
  const refreshUser = useAuthStore((state) => state.refreshUser);
  const [notice, setNotice] = useState<{ message: string; tone: NoticeTone } | null>(null);
  const [editing, setEditing] = useState(false);
  const [signOutOpen, setSignOutOpen] = useState(false);
  const profile = useQuery({ queryKey: ['client-profile'], queryFn: () => clientsApi.me() });
  const { control, handleSubmit, reset } = useForm<Values>({
    resolver: zodResolver(profileSchema),
    defaultValues: { firstName: user?.firstName ?? '', lastName: user?.lastName ?? '', phone: user?.phone ?? '', bio: '' },
  });

  useEffect(() => {
    if (profile.data) {
      reset({
        firstName: profile.data.user.firstName,
        lastName: profile.data.user.lastName,
        phone: profile.data.user.phone ?? '',
        bio: profile.data.bio ?? '',
      });
    }
  }, [profile.data, reset]);

  const save = useMutation({
    mutationFn: async (values: Values) => {
      await usersApi.updateMe({
        firstName: values.firstName,
        lastName: values.lastName,
        ...(values.phone ? { phone: values.phone } : {}),
      });
      return clientsApi.update({ bio: values.bio || undefined });
    },
    onSuccess: async () => {
      await refreshUser();
      await queryClient.invalidateQueries({ queryKey: ['client-profile'] });
      setEditing(false);
      setNotice({ message: t("ui.profile-updated"), tone: 'success' });
      showToast(t("ui.profile-updated"), 'success');
    },
    onError: (error) => setNotice({ message: toApiError(error).message, tone: 'error' }),
  });

  const openProvider = async () => {
    await useAppStore.getState().setActiveExperience('provider');
    router.replace('/provider');
  };

  const confirmSignOut = async () => {
    setSignOutOpen(false);
    await signOut();
    showToast(t("ui.signed-out"), 'success');
  };

  const iconColor = colors.primaryDark;

  return (
    <Screen padded={false}>
      <PageHero
        leading={<Avatar uri={user?.avatarUrl} name={`${user?.firstName ?? ''} ${user?.lastName ?? ''}`} size={76} />}
        title={`${user?.firstName ?? ''} ${user?.lastName ?? ''}`.trim()}
        subtitle={user?.email}
        badges={
          !editing && profile.data ? <Button label={t('core.edit')} size="sm" onPress={() => setEditing(true)} /> : undefined
        }
      />

      <View style={styles.body}>
      <Notice message={notice?.message ?? null} tone={notice?.tone} />

      {profile.isError ? (
        <ErrorState message={t("ui.your-profile-could-not-be")} onRetry={() => void profile.refetch()} />
      ) : null}
      {editing ? (
        <Card variant="elevated">
          <SectionHeader title={t("ui.edit-profile")} />
          <View style={styles.form}>
            <FormInput label={t("ui.first-name")} control={control} name="firstName" />
            <FormInput label={t("ui.last-name")} control={control} name="lastName" />
            <FormInput label={t("ui.phone")} control={control} name="phone" keyboardType="phone-pad" />
            <FormInput label={t("ui.bio")} control={control} name="bio" multiline numberOfLines={3} />
            <View style={styles.actions}>
              <Button label={t("ui.save")} onPress={handleSubmit((values) => save.mutate(values))} loading={save.isPending} fullWidth />
              <Button label={t("messaging.cancel")} variant="secondary" onPress={() => setEditing(false)} fullWidth />
            </View>
          </View>
        </Card>
      ) : null}

      {user?.email && !user.emailVerified ? (
        <Card variant="muted">
          <Text style={[typography.small, { color: colors.textSecondary }]}>{t('core.confirmEmail')}</Text>
          <Button label={t("ui.verify-email")} variant="secondary" size="sm" onPress={() => router.push('/verify-email')} />
        </Card>
      ) : null}

      <Card style={styles.menuGroup}>
        <MenuRow icon={<UserCheck size={18} color={iconColor} />} label={t('follow.title')} onPress={() => router.push('/favorites')} />
        <MenuRow icon={<Images size={18} color={iconColor} />} label={t('ideas.saved')} onPress={() => router.push({ pathname: '/ideas', params: { saved: '1' } })} />
        <MenuRow icon={<CalendarHeart size={18} color={iconColor} />} label={t('plans.title')} onPress={() => router.push('/plans')} />
        <MenuRow icon={<BellRing size={18} color={iconColor} />} label={t('reminders.title')} onPress={() => router.push('/reminders')} />
        <MenuRow icon={<Gift size={18} color={iconColor} />} label={t('invite.title')} onPress={() => router.push('/invite')} />
        <MenuRow icon={<Bookmark size={18} color={iconColor} />} label={t('core.searchAlerts')} onPress={() => router.push('/saved-searches')} />
        <MenuRow icon={<MapPin size={18} color={iconColor} />} label={t('core.myArea')} onPress={() => router.push('/location')} />
        <MenuRow icon={<ShieldCheck size={18} color={iconColor} />} label={t('promise.title')} onPress={() => router.push('/promise')} />
        <MenuRow icon={<Tag size={18} color={iconColor} />} label={t('guide.title')} onPress={() => router.push('/prices')} />
        <MenuRow icon={<FileText size={18} color={iconColor} />} label={t('core.jobProblems')} onPress={() => router.push('/disputes')} />
        <MenuRow icon={<CircleHelp size={18} color={iconColor} />} label={t('core.help')} onPress={() => router.push('/assistant')} />
        <MenuRow icon={<Settings2 size={18} color={iconColor} />} label={t('core.settings')} onPress={() => router.push('/account')} />
      </Card>

      <Card style={styles.menuGroup}>
        {user?.role === 'PROVIDER' ? (
          <MenuRow icon={<Building2 size={18} color={iconColor} />} label={t('core.toProvider')} onPress={() => void openProvider()} />
        ) : (
          <MenuRow icon={<UserPlus size={18} color={iconColor} />} label={t('core.offerAction')} onPress={() => router.push('/become-provider')} />
        )}
        <MenuRow icon={<LogOut size={18} color={colors.danger} />} label={t('core.signOut')} destructive onPress={() => setSignOutOpen(true)} />
      </Card>

      <ConfirmDialog
        visible={signOutOpen}
        title={t("ui.sign-out-2")}
        message={t("ui.you-will-need-to-sign")}
        confirmLabel={t("ui.sign-out")}
        cancelLabel={t("ui.stay-signed-in")}
        destructive
        onConfirm={() => void confirmSignOut()}
        onCancel={() => setSignOutOpen(false)}
      />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { gap: spacing.lg, padding: spacing.lg, paddingTop: spacing.xl, paddingBottom: spacing.xl },
  form: { gap: spacing.md },
  actions: { gap: spacing.sm },
  menuGroup: { gap: 0, padding: spacing.xs },
});
