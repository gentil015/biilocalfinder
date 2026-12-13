import { useI18n } from '@/src/i18n';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, Bookmark, Building2, FileText, Flag, Heart, LogOut, MapPin, Scale, Settings2, ShieldCheck, Sparkles, UserPlus, UserRound } from '@/src/components/icons';
import { useRouter } from 'expo-router';
import { useEffect, useState, type ReactNode } from 'react';
import { useForm } from 'react-hook-form';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/src/components/ui/Typography';
import { z } from 'zod';
import { Avatar, Badge } from '@/src/components/ui/Badges';
import { Button } from '@/src/components/ui/Button';
import { Card, SectionHeader } from '@/src/components/ui/Card';
import { ConfirmDialog } from '@/src/components/ui/ConfirmDialog';
import { FormInput } from '@/src/components/ui/FormInput';
import { MenuRow } from '@/src/components/ui/MenuRow';
import { Notice, type NoticeTone } from '@/src/components/ui/Notice';
import { Screen } from '@/src/components/ui/Screen';
import { ListSkeleton, ProfileSkeleton } from '@/src/components/ui/Skeleton';
import { ErrorState } from '@/src/components/ui/States';
import { useToast } from '@/src/components/ui/Toast';
import { MARKETPLACE_HERO_IMAGE } from '@/src/constants/marketplace';
import { toApiError } from '@/src/services/api/errors';
import { clientsApi, usersApi } from '@/src/services/api/endpoints/users';
import { useAppStore } from '@/src/stores/app.store';
import { useAuthStore } from '@/src/stores/auth.store';
import { useTheme } from '@/src/theme/ThemeProvider';
import { radius, spacing } from '@/src/theme/metrics';
import { registerSchema } from '@/src/utils/validation';

const profileSchema = z.object({
  firstName: registerSchema.shape.firstName,
  lastName: registerSchema.shape.lastName,
  phone: z.string().trim().max(30).optional(),
  bio: z.string().max(1000).optional(),
});
type Values = z.infer<typeof profileSchema>;

function MenuSection({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <View style={{ gap: spacing.sm }}>
      <SectionHeader title={title} subtitle={subtitle} />
      <Card style={styles.menuGroup}>{children}</Card>
    </View>
  );
}

export default function CustomerProfileScreen() {
  const { t } = useI18n();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const { colors, typography, elevation } = useTheme();
  const user = useAuthStore((state) => state.user);
  const signOut = useAuthStore((state) => state.signOut);
  const refreshUser = useAuthStore((state) => state.refreshUser);
  const activeExperience = useAppStore((state) => state.activeExperience);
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

  const switchExperience = async () => {
    const next = activeExperience === 'provider' ? 'customer' : 'provider';
    await useAppStore.getState().setActiveExperience(next);
    router.replace(next === 'provider' ? '/provider' : '/');
  };

  const confirmSignOut = async () => {
    setSignOutOpen(false);
    await signOut();
    showToast(t("ui.signed-out"), 'success');
  };

  const iconColor = colors.primaryDark;

  return (
    <Screen padded={false} contentStyle={{ paddingBottom: spacing.xxxl }}>
      <View style={[styles.hero, { backgroundColor: colors.primaryDark }, elevation.raised]}>
        <Image source={{ uri: MARKETPLACE_HERO_IMAGE }} style={StyleSheet.absoluteFill} resizeMode="cover" />
        <View style={styles.heroOverlay} />
        <View style={styles.heroGlow} />
        <View style={styles.heroContent}>
          <View style={styles.heroTop}>
            <View style={styles.brandRow}>
              <View style={styles.brandDot} />
              <Text style={[typography.eyebrow, { color: colors.white }]}>{t("ui.my-profile")}</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("ui.account-and-preferences")}
              onPress={() => router.push('/account')}
              style={({ pressed }) => [styles.heroAction, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }, elevation.subtle, pressed && styles.pressed]}
            >
              <Settings2 size={19} color={colors.text} />
            </Pressable>
          </View>

          <View style={styles.identityRow}>
            <View style={styles.avatarWrap}>
              <Avatar uri={user?.avatarUrl} name={`${user?.firstName ?? ''} ${user?.lastName ?? ''}`} size={76} />
            </View>
            <View style={styles.identity}>
              <View style={styles.badges}>
                <Badge label={user?.role ?? 'CLIENT'} tone="accent" />
                {user?.emailVerified ? <Badge label={t("ui.email-verified")} tone="success" /> : null}
              </View>
              <Text style={[typography.h1, { color: colors.white }]} numberOfLines={2}>
                {user?.firstName} {user?.lastName}
              </Text>
              <Text style={[typography.small, styles.heroSubtitle]} numberOfLines={1}>{user?.email}</Text>
            </View>
          </View>

          {!editing ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("ui.edit-profile")}
              onPress={() => setEditing(true)}
              style={({ pressed }) => [styles.heroPrimary, { backgroundColor: colors.gold }, pressed && styles.pressed]}
            >
              <UserRound size={16} color={colors.primaryDark} />
              <Text style={[typography.button, { color: colors.primaryDark }]}>{t("ui.edit-profile")}</Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      <View style={styles.body}>
        <Notice message={notice?.message ?? null} tone={notice?.tone} />

        {profile.isError ? (
          <ErrorState message={t("ui.your-profile-could-not-be")} onRetry={() => void profile.refetch()} />
        ) : profile.isPending ? (
          <>
            <ProfileSkeleton />
            <ListSkeleton rows={5} />
          </>
        ) : (
          <>
            {editing ? (
              <Card variant="elevated" style={[styles.editCard, elevation.subtle]}>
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

            <MenuSection title={t("ui.saved-for-later")} subtitle={t("ui.pick-up-where-you-left")}>
              <MenuRow icon={<Heart size={18} color={iconColor} />} label={t("ui.favorites")} onPress={() => router.push('/favorites')} />
              <MenuRow icon={<Bookmark size={18} color={iconColor} />} label={t("ui.saved-searches")} onPress={() => router.push('/saved-searches')} />
              <MenuRow icon={<Scale size={18} color={iconColor} />} label={t("ui.compare-providers")} onPress={() => router.push('/compare')} />
            </MenuSection>

            <MenuSection title={t("ui.support-and-safety")} subtitle={t("ui.get-help-and-manage-what")}>
              <MenuRow icon={<Sparkles size={18} color={iconColor} />} label={t("ui.ask-bii-assistant")} onPress={() => router.push('/assistant')} />
              <MenuRow icon={<FileText size={18} color={iconColor} />} label={t("ui.disputes")} onPress={() => router.push('/disputes')} />
              <MenuRow icon={<Flag size={18} color={iconColor} />} label={t("ui.my-reports")} onPress={() => router.push('/reports')} />
            </MenuSection>

            <MenuSection title={t("settings.preferences")} subtitle={t("ui.account-details-and-how-we")}>
              <MenuRow icon={<Settings2 size={18} color={iconColor} />} label={t("ui.account-preferences")} onPress={() => router.push('/account')} />
              <MenuRow icon={<Bell size={18} color={iconColor} />} label={t("ui.notification-settings")} value={t("settings.preferences")} onPress={() => router.push('/notifications?tab=preferences')} />
              <MenuRow icon={<MapPin size={18} color={iconColor} />} label={t("ui.saved-location")} onPress={() => router.push('/location')} />
              <MenuRow icon={<ShieldCheck size={18} color={iconColor} />} label={t("ui.verify-email")} onPress={() => router.push('/verify-email')} />
              {user?.role === 'CLIENT' ? (
                <MenuRow icon={<UserPlus size={18} color={iconColor} />} label={t("ui.become-a-provider")} onPress={() => router.push('/become-provider')} />
              ) : null}
            </MenuSection>

            {user?.role === 'PROVIDER' ? (
              <MenuSection title={t("ui.experience")}>
                <MenuRow
                  icon={<Building2 size={18} color={iconColor} />}
                  label={activeExperience === 'provider' ? t("ui.switch-to-customer-mode") : t("ui.switch-to-provider-mode")}
                  value={activeExperience === 'provider' ? t("provider.requests.eyebrow") : t("ui.customer")}
                  onPress={() => void switchExperience()}
                />
              </MenuSection>
            ) : null}

            <Button
              label={t("ui.sign-out")}
              variant="secondary"
              icon={<LogOut size={16} color={iconColor} />}
              onPress={() => setSignOutOpen(true)}
              fullWidth
            />
          </>
        )}
      </View>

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
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xl,
    gap: spacing.lg,
    overflow: 'hidden',
    borderBottomLeftRadius: radius.xl,
    borderBottomRightRadius: radius.xl,
  },
  heroOverlay: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(4, 38, 29, 0.8)' },
  heroGlow: {
    position: 'absolute',
    width: 240,
    height: 240,
    borderRadius: 120,
    backgroundColor: 'rgba(216, 166, 78, 0.18)',
    top: -120,
    right: -70,
  },
  heroContent: { gap: spacing.lg },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  brandDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#B8893B' },
  heroAction: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, borderWidth: 1 },
  identityRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  avatarWrap: {
    padding: 2,
    borderRadius: radius.xl,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.35)',
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
  identity: { flex: 1, gap: spacing.xs, minWidth: 0 },
  badges: { flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap' },
  heroSubtitle: { color: 'rgba(255,255,255,0.75)' },
  heroPrimary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    borderRadius: radius.pill,
    paddingVertical: spacing.sm,
  },
  body: { paddingHorizontal: spacing.lg, paddingTop: spacing.xl, gap: spacing.lg },
  editCard: { borderColor: 'transparent', gap: spacing.md },
  form: { gap: spacing.md },
  actions: { gap: spacing.sm },
  menuGroup: { gap: 0, paddingVertical: spacing.xs },
  pressed: { opacity: 0.85 },
});
