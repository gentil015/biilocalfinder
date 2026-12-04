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
      setNotice({ message: 'Profile updated.', tone: 'success' });
      showToast('Profile updated.', 'success');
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
    showToast('Signed out.', 'success');
  };

  const iconColor = colors.primaryDark;

  return (
    <Screen padded={false} contentStyle={{ paddingBottom: spacing.xxxl }}>
      <View style={[styles.hero, { backgroundColor: colors.primaryDark }, elevation.raised]}>
        <Image source={MARKETPLACE_HERO_IMAGE} style={StyleSheet.absoluteFill} resizeMode="cover" />
        <View style={styles.heroOverlay} />
        <View style={styles.heroGlow} />
        <View style={styles.heroContent}>
          <View style={styles.heroTop}>
            <View style={styles.brandRow}>
              <View style={styles.brandDot} />
              <Text style={[typography.eyebrow, { color: colors.white }]}>MY PROFILE</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Account and preferences"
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
                {user?.emailVerified ? <Badge label="Email verified" tone="success" /> : null}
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
              accessibilityLabel="Edit profile"
              onPress={() => setEditing(true)}
              style={({ pressed }) => [styles.heroPrimary, { backgroundColor: colors.gold }, pressed && styles.pressed]}
            >
              <UserRound size={16} color={colors.primaryDark} />
              <Text style={[typography.button, { color: colors.primaryDark }]}>Edit profile</Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      <View style={styles.body}>
        <Notice message={notice?.message ?? null} tone={notice?.tone} />

        {profile.isError ? (
          <ErrorState message="Your profile could not be loaded." onRetry={() => void profile.refetch()} />
        ) : profile.isPending ? (
          <>
            <ProfileSkeleton />
            <ListSkeleton rows={5} />
          </>
        ) : (
          <>
            {editing ? (
              <Card style={styles.editCard}>
                <View style={styles.form}>
                  <FormInput label="First name" control={control} name="firstName" />
                  <FormInput label="Last name" control={control} name="lastName" />
                  <FormInput label="Phone" control={control} name="phone" keyboardType="phone-pad" />
                  <FormInput label="Bio" control={control} name="bio" multiline numberOfLines={3} />
                  <View style={styles.actions}>
                    <Button label="Save" onPress={handleSubmit((values) => save.mutate(values))} loading={save.isPending} />
                    <Button label="Cancel" variant="secondary" onPress={() => setEditing(false)} />
                  </View>
                </View>
              </Card>
            ) : null}

            <MenuSection title="Saved for later" subtitle="Pick up where you left off.">
              <MenuRow icon={<Heart size={18} color={iconColor} />} label="Favorites" onPress={() => router.push('/favorites')} />
              <MenuRow icon={<Bookmark size={18} color={iconColor} />} label="Saved searches" onPress={() => router.push('/saved-searches')} />
              <MenuRow icon={<Scale size={18} color={iconColor} />} label="Compare providers" onPress={() => router.push('/compare')} />
            </MenuSection>

            <MenuSection title="Support and safety" subtitle="Get help and manage what you send.">
              <MenuRow icon={<Sparkles size={18} color={iconColor} />} label="Ask BII Assistant" onPress={() => router.push('/assistant')} />
              <MenuRow icon={<FileText size={18} color={iconColor} />} label="Disputes" onPress={() => router.push('/disputes')} />
              <MenuRow icon={<Flag size={18} color={iconColor} />} label="My reports" onPress={() => router.push('/reports')} />
            </MenuSection>

            <MenuSection title="Preferences" subtitle="Account details and how we contact you.">
              <MenuRow icon={<Settings2 size={18} color={iconColor} />} label="Account & preferences" onPress={() => router.push('/account')} />
              <MenuRow icon={<Bell size={18} color={iconColor} />} label="Notification settings" value="Preferences" onPress={() => router.push('/notifications?tab=preferences')} />
              <MenuRow icon={<MapPin size={18} color={iconColor} />} label="Saved location" onPress={() => router.push('/location')} />
              <MenuRow icon={<ShieldCheck size={18} color={iconColor} />} label="Verify contact details" onPress={() => router.push('/verify-contact')} />
              {user?.role === 'CLIENT' ? (
                <MenuRow icon={<UserPlus size={18} color={iconColor} />} label="Become a provider" onPress={() => router.push('/become-provider')} />
              ) : null}
            </MenuSection>

            {user?.role === 'PROVIDER' ? (
              <MenuSection title="Experience">
                <MenuRow
                  icon={<Building2 size={18} color={iconColor} />}
                  label={activeExperience === 'provider' ? 'Switch to customer mode' : 'Switch to provider mode'}
                  value={activeExperience === 'provider' ? 'Provider' : 'Customer'}
                  onPress={() => void switchExperience()}
                />
              </MenuSection>
            ) : null}

            <Button
              label="Sign out"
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
        title="Sign out?"
        message="You will need to sign in again to continue."
        confirmLabel="Sign out"
        cancelLabel="Stay signed in"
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
  brandDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: '#D8A64E' },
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
  editCard: { borderColor: 'transparent' },
  form: { gap: spacing.md },
  actions: { flexDirection: 'row', gap: spacing.sm },
  menuGroup: { gap: 0, paddingVertical: spacing.xs },
  pressed: { opacity: 0.85 },
});
