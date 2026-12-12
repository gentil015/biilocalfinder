import { useMutation, useQuery } from '@tanstack/react-query';
import { Bell, Bookmark, Download, Flag, Languages, LockKeyhole, Scale, ShieldCheck, Sparkles, Trash2, UserRound } from '@/src/components/icons';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, Share, StyleSheet, View } from 'react-native';
import { Text } from '@/src/components/ui/Typography';
import { AppScreenHeader } from '@/src/components/ui/AppScreenHeader';
import { BottomSheet } from '@/src/components/ui/BottomSheet';
import { Button } from '@/src/components/ui/Button';
import { RoleGuardLoading } from '@/src/components/layout/RoleGuardLoading';
import { Card, SectionHeader } from '@/src/components/ui/Card';
import { ConfirmDialog } from '@/src/components/ui/ConfirmDialog';
import { Input } from '@/src/components/ui/Input';
import { MenuRow } from '@/src/components/ui/MenuRow';
import { Notice, type NoticeTone } from '@/src/components/ui/Notice';
import { Screen } from '@/src/components/ui/Screen';
import { ListSkeleton, ProfileSkeleton } from '@/src/components/ui/Skeleton';
import { ErrorState } from '@/src/components/ui/States';
import { useRoleGuard } from '@/src/hooks/useRoleGuard';
import { useI18n } from '@/src/i18n';
import { toApiError } from '@/src/services/api/errors';
import { usersApi } from '@/src/services/api/endpoints/users';
import { useAuthStore } from '@/src/stores/auth.store';
import { useTheme } from '@/src/theme/ThemeProvider';
import { spacing, typography } from '@/src/theme/metrics';
import { formatDisplayName } from '@/src/utils/format';

const DELETE_PHRASE = 'DELETE';

export default function AccountScreen() {
  const { ready } = useRoleGuard(['CLIENT', 'PROVIDER']);
  const router = useRouter();
  const { colors } = useTheme();
  const { t, localeName } = useI18n();
  const status = useAuthStore((state) => state.status);
  const storeUser = useAuthStore((state) => state.user);
  const signOut = useAuthStore((state) => state.signOut);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [signOutOpen, setSignOutOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [confirmText, setConfirmText] = useState('');
  const [exportJson, setExportJson] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ message: string; tone: NoticeTone } | null>(null);
  const account = useQuery({ queryKey: ['account', 'me'], queryFn: () => usersApi.me() });

  const exportData = useMutation({
    mutationFn: () => usersApi.requestExport(),
    onSuccess: (data) => {
      setExportJson(JSON.stringify(data, null, 2) ?? 'null');
      setNotice({ message: t('account.exportCreated'), tone: 'success' });
    },
    onError: (error) => setNotice({ message: toApiError(error).message, tone: 'error' }),
  });

  const removeAccount = useMutation({
    mutationFn: () => usersApi.deleteAccount(password),
    onSuccess: async () => {
      setDeleteOpen(false);
      setPassword('');
      setConfirmText('');
      await signOut();
      router.replace('/(auth)/login');
    },
    onError: (error) => setNotice({ message: toApiError(error).message, tone: 'error' }),
  });

  if (status === 'loading' || account.isPending) {
    return (
      <Screen contentStyle={{ gap: spacing.lg }}>
        <AppScreenHeader title={t('account.title')} eyebrow={t('account.eyebrow')} back />
        <ProfileSkeleton />
        <ListSkeleton rows={4} />
      </Screen>
    );
  }

  const user = account.data ?? storeUser;

  if (!ready) return <RoleGuardLoading />;

  const iconColor = colors.primaryDark;
  const canDelete = Boolean(password) && confirmText.trim().toUpperCase() === DELETE_PHRASE;

  return (
    <Screen contentStyle={{ gap: spacing.lg }}>
      <AppScreenHeader
        title={t('account.title')}
        eyebrow={t('account.eyebrow')}
        subtitle={t('account.subtitle')}
        back
      />
      <Notice message={notice?.message ?? null} tone={notice?.tone} />

      {account.isError ? (
        <ErrorState
          message={t('account.loadError')}
          onRetry={() => void account.refetch()}
        />
      ) : !user ? (
        <ErrorState
          title={t('account.signInRequired')}
          message={t('account.signInBody')}
          onRetry={() => router.push('/(auth)/login')}
        />
      ) : (
        <>
          <Card variant="elevated">
            <Text style={[typography.h3, { color: colors.text }]}>
              {formatDisplayName(`${user.firstName ?? ''} ${user.lastName ?? ''}`)}
            </Text>
            <Text style={[typography.small, { color: colors.textMuted }]}>{user.email}</Text>
            <Text style={[typography.caption, { color: colors.textSecondary }]}>
              {t('account.role', { role: user.role })}
            </Text>
            <MenuRow
              icon={<UserRound size={18} color={iconColor} />}
              label={t('account.editProfile')}
              onPress={() =>
                router.push(
                  user.role === 'PROVIDER'
                    ? '/provider/profile'
                    : '/profile',
                )
              }
            />
            <MenuRow
              icon={<ShieldCheck size={18} color={iconColor} />}
              label={t('account.verification')}
              onPress={() => router.push('/verification')}
            />
            <MenuRow
              icon={<LockKeyhole size={18} color={iconColor} />}
              label={t('account.security')}
              value={user.googleLinked ? t('account.googleLinked') : undefined}
              onPress={() => router.push('/settings/security')}
            />
          </Card>

          <View style={{ gap: spacing.sm }}>
            <SectionHeader
              title={t('account.activity')}
              subtitle={t('account.activitySubtitle')}
            />
            <Card style={styles.menuGroup}>
              <MenuRow
                icon={<Bookmark size={18} color={iconColor} />}
                label={t('account.savedSearches')}
                onPress={() => router.push('/saved-searches')}
              />
              <MenuRow
                icon={<Scale size={18} color={iconColor} />}
                label={t('account.disputes')}
                onPress={() => router.push('/disputes')}
              />
              <MenuRow
                icon={<Flag size={18} color={iconColor} />}
                label={t('account.reports')}
                onPress={() => router.push('/reports')}
              />
              <MenuRow
                icon={<Sparkles size={18} color={iconColor} />}
                label={t('account.assistant')}
                onPress={() => router.push('/assistant')}
              />
              <MenuRow
                icon={<Bell size={18} color={iconColor} />}
                label={t('account.notifications')}
                onPress={() => router.push('/notifications')}
              />
            </Card>
          </View>

          <View style={{ gap: spacing.sm }}>
            <SectionHeader
              title={t('account.preferences')}
              subtitle={t('account.preferencesSubtitle')}
            />
            <Card style={styles.menuGroup}>
              <MenuRow
                icon={<Sparkles size={18} color={iconColor} />}
                label={t('account.personalization')}
                onPress={() => router.push('/settings/personalization')}
              />
              <MenuRow
                icon={<Languages size={18} color={iconColor} />}
                label={t('account.language')}
                value={localeName}
                onPress={() => router.push('/settings/language')}
              />
            </Card>
          </View>

          <View style={{ gap: spacing.sm }}>
            <SectionHeader
              title={t('account.privacy')}
              subtitle={t('account.privacySubtitle')}
            />
            <Card>
              <Button
                label={t('account.downloadData')}
                variant="secondary"
                icon={<Download size={16} color={iconColor} />}
                loading={exportData.isPending}
                onPress={() => exportData.mutate()}
                fullWidth
              />
              {exportJson ? (
                <View style={styles.export}>
                  <Notice message={t('account.exportReady')} tone="info" />
                  <ScrollView style={styles.jsonBox} nestedScrollEnabled>
                    <Text selectable style={[typography.caption, { color: colors.text }]}>{exportJson}</Text>
                  </ScrollView>
                  <Button
                    label={t('account.shareJson')}
                    variant="secondary"
                    size="sm"
                    onPress={() =>
                      void Share.share({ message: exportJson }).catch(() =>
                        setNotice({ message: t('account.shareUnavailable'), tone: 'warning' }),
                      )
                    }
                  />
                </View>
              ) : null}
              <Button
                label={t('account.deleteTitle')}
                variant="danger"
                icon={<Trash2 size={16} color={colors.white} />}
                onPress={() => {
                  setDeleteOpen(true);
                  setPassword('');
                  setConfirmText('');
                  setNotice(null);
                }}
                fullWidth
              />
              <Notice message={t('account.deleteWarning')} tone="warning" />
            </Card>
          </View>

          <Card>
            <Button
              label={t('account.signOut')}
              variant="secondary"
              onPress={() => setSignOutOpen(true)}
              fullWidth
            />
          </Card>
        </>
      )}

      <BottomSheet
        visible={deleteOpen}
        title={t('account.deleteTitle')}
        onClose={() => {
          if (!removeAccount.isPending) setDeleteOpen(false);
        }}
        footer={
          <View style={styles.actions}>
            <Button
              label={t('common.cancel')}
              variant="secondary"
              disabled={removeAccount.isPending}
              onPress={() => {
                setDeleteOpen(false);
                setPassword('');
                setConfirmText('');
              }}
            />
            <Button
              label={t('account.deletePermanent')}
              variant="danger"
              loading={removeAccount.isPending}
              disabled={!canDelete}
              onPress={() => removeAccount.mutate()}
            />
          </View>
        }
      >
        <Notice message={t('account.deleteHint')} tone="warning" />
        <Input
          label={t('common.password')}
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          autoCapitalize="none"
        />
        <Input
          label={t('account.confirmDelete', { phrase: DELETE_PHRASE })}
          value={confirmText}
          onChangeText={setConfirmText}
          autoCapitalize="characters"
          placeholder={DELETE_PHRASE}
        />
      </BottomSheet>

      <ConfirmDialog
        visible={signOutOpen}
        title={t('ui.sign-out-2')}
        message={t('ui.you-will-need-to-sign')}
        confirmLabel={t('ui.sign-out')}
        cancelLabel={t('ui.stay-signed-in')}
        destructive
        onConfirm={() => {
          setSignOutOpen(false);
          void signOut();
        }}
        onCancel={() => setSignOutOpen(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  menuGroup: { gap: 0, paddingVertical: 4 },
  export: { gap: 12 },
  jsonBox: { maxHeight: 200, borderRadius: 12, borderWidth: 1, padding: 12 },
  actions: { flexDirection: 'row', gap: 8 },
});
