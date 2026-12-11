import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Svg, Path } from 'react-native-svg';
import { CheckCircle2, Mail, ShieldCheck, X } from '@/src/components/icons';
import { AppScreenHeader } from '@/src/components/ui/AppScreenHeader';
import { BottomSheet } from '@/src/components/ui/BottomSheet';
import { Button } from '@/src/components/ui/Button';
import { Card, SectionHeader } from '@/src/components/ui/Card';
import { Input } from '@/src/components/ui/Input';
import { Notice, type NoticeTone } from '@/src/components/ui/Notice';
import { Screen } from '@/src/components/ui/Screen';
import { Skeleton } from '@/src/components/ui/Skeleton';
import { ErrorState } from '@/src/components/ui/States';
import { Text } from '@/src/components/ui/Typography';
import { useToast } from '@/src/components/ui/Toast';
import { useRoleGuard } from '@/src/hooks/useRoleGuard';
import { RoleGuardLoading } from '@/src/components/layout/RoleGuardLoading';
import { authApi } from '@/src/services/api/endpoints/auth';
import { usersApi } from '@/src/services/api/endpoints/users';
import { toApiError } from '@/src/services/api/errors';
import { isGoogleSignInAvailable, signInWithGoogle, signOutGoogle } from '@/src/services/auth/google';
import { useAuthStore } from '@/src/stores/auth.store';
import { useTheme } from '@/src/theme/ThemeProvider';
import { spacing, typography } from '@/src/theme/metrics';

function GoogleLogo({ size = 22 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" accessibilityLabel="Google">
      <Path
        fill="#4285F4"
        d="M23.52 12.27c0-.82-.07-1.6-.21-2.36H12v4.47h6.46a5.52 5.52 0 0 1-2.4 3.62v3h3.88c2.27-2.09 3.58-5.17 3.58-8.73Z"
      />
      <Path
        fill="#34A853"
        d="M12 24c3.24 0 5.96-1.07 7.95-2.9l-3.88-3.01c-1.08.72-2.45 1.15-4.07 1.15-3.13 0-5.78-2.11-6.73-4.96H1.26v3.11A12 12 0 0 0 12 24Z"
      />
      <Path
        fill="#FBBC05"
        d="M5.27 14.28A7.2 7.2 0 0 1 4.89 12c0-.79.14-1.56.38-2.28V6.61H1.26A12 12 0 0 0 0 12c0 1.94.46 3.77 1.26 5.39l4.01-3.11Z"
      />
      <Path
        fill="#EA4335"
        d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.26 6.61l4.01 3.11C6.22 6.87 8.87 4.76 12 4.76Z"
      />
    </Svg>
  );
}

export default function SecurityScreen() {
  const { ready } = useRoleGuard(['CLIENT', 'PROVIDER']);
  const router = useRouter();
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const { colors } = useTheme();
  const storeUser = useAuthStore((state) => state.user);
  const refreshUser = useAuthStore((state) => state.refreshUser);
  const [notice, setNotice] = useState<{ message: string; tone: NoticeTone } | null>(null);
  const [disconnectOpen, setDisconnectOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [connecting, setConnecting] = useState(false);

  const account = useQuery({ queryKey: ['account', 'me'], queryFn: () => usersApi.me() });
  const user = account.data ?? storeUser;

  const afterChange = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['account', 'me'] }),
      refreshUser(),
    ]);
  };

  const disconnect = useMutation({
    mutationFn: (payload: { password?: string }) => authApi.googleDisconnect(payload),
    onSuccess: async () => {
      await signOutGoogle().catch(() => undefined);
      await afterChange();
      setDisconnectOpen(false);
      setPassword('');
      setNotice({
        message: 'Google was disconnected. Use your email and password to sign in.',
        tone: 'success',
      });
      showToast('Google disconnected', 'success');
    },
    onError: (error) => setNotice({ message: toApiError(error).message, tone: 'error' }),
  });

  async function connectGoogle() {
    setConnecting(true);
    setNotice(null);
    try {
      const idToken = await signInWithGoogle();
      if (!idToken) return; // user cancelled
      const status = await authApi.googleConnect({ idToken });
      await afterChange();
      setNotice({
        message: status.googleEmail
          ? `Google is now connected as ${status.googleEmail}. You can use it to sign in next time.`
          : 'Google is now connected to your account.',
        tone: 'success',
      });
      showToast('Google connected', 'success');
    } catch (error) {
      const message =
        error instanceof Error && !('status' in error)
          ? error.message
          : toApiError(error).message;
      setNotice({ message, tone: 'error' });
    } finally {
      setConnecting(false);
    }
  }

  if (!ready) return <RoleGuardLoading />;

  const linked = Boolean(user?.googleLinked);
  // Older payloads omit hasPassword; assume a password exists and let the
  // server reject the unlink if the account is Google-only.
  const hasPassword = user?.hasPassword !== false;
  const googleAvailable = isGoogleSignInAvailable();
  const canDisconnect = hasPassword && Boolean(password);

  return (
    <Screen contentStyle={{ gap: spacing.lg }}>
      <AppScreenHeader
        title="Sign-in & security"
        eyebrow="Account"
        subtitle="Manage the ways you sign in to Bii LocalFinder"
      />
      <Notice message={notice?.message ?? null} tone={notice?.tone} />

      {account.isError ? (
        <ErrorState
          message="Your sign-in methods could not be loaded."
          onRetry={() => void account.refetch()}
        />
      ) : !user ? (
        <ErrorState
          title="Sign in required"
          message="Sign in to manage your sign-in methods."
          onRetry={() => router.push('/(auth)/login')}
        />
      ) : account.isPending ? (
        <View style={{ gap: spacing.sm }}>
          <Skeleton height={96} />
          <Skeleton height={96} />
        </View>
      ) : (
        <>
          <Card>
            <SectionHeader title="Sign-in methods" subtitle="Use either method on any device." />

            <View style={styles.methodRow}>
              <View style={[styles.iconWrap, { backgroundColor: colors.surfaceAlt }]}>
                <Mail size={20} color={colors.primaryDark} />
              </View>
              <View style={styles.methodText}>
                <Text style={[typography.bodyStrong, { color: colors.text }]}>Email &amp; password</Text>
                <Text numberOfLines={1} style={[typography.caption, { color: colors.textMuted }]}>
                  {user.email}
                </Text>
              </View>
              <View
                style={[
                  styles.statusPill,
                  { backgroundColor: hasPassword ? colors.successSoft : colors.warningSoft },
                ]}
              >
                <Text style={[typography.caption, { color: hasPassword ? colors.success : colors.warning }]}>
                  {hasPassword ? 'Password set' : 'No password'}
                </Text>
              </View>
            </View>

            <View style={[styles.divider, { backgroundColor: colors.border }]} />

            <View style={styles.methodRow}>
              <View style={[styles.iconWrap, { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border }]}>
                <GoogleLogo />
              </View>
              <View style={styles.methodText}>
                <Text style={[typography.bodyStrong, { color: colors.text }]}>Google</Text>
                <Text numberOfLines={2} style={[typography.caption, { color: colors.textMuted }]}>
                  {linked
                    ? `Connected${user.googleEmail ? ` as ${user.googleEmail}` : ''}`
                    : 'Not connected. Sign in faster with your Google account.'}
                </Text>
              </View>
              {linked ? (
                <View style={[styles.statusPill, { backgroundColor: colors.successSoft }]}>
                  <CheckCircle2 size={13} color={colors.success} />
                  <Text style={[typography.caption, { color: colors.success }]}>Connected</Text>
                </View>
              ) : null}
            </View>

            <View style={{ marginTop: spacing.sm }}>
              {linked ? (
                <Button
                  label="Disconnect Google"
                  variant="secondary"
                  icon={<X size={16} color={colors.primaryDark} />}
                  fullWidth
                  onPress={() => {
                    setDisconnectOpen(true);
                    setPassword('');
                    setNotice(null);
                  }}
                />
              ) : googleAvailable ? (
                <Button
                  label={connecting ? 'Connecting…' : 'Connect Google'}
                  variant="secondary"
                  icon={<GoogleLogo size={16} />}
                  loading={connecting}
                  disabled={connecting}
                  fullWidth
                  onPress={() => void connectGoogle()}
                />
              ) : (
                <Notice
                  message="Google sign-in needs the installed Bii LocalFinder app. Update to the latest version to link Google."
                  tone="info"
                />
              )}
            </View>
          </Card>

          <Card>
            <View style={styles.hintRow}>
              <ShieldCheck size={18} color={colors.primaryDark} />
              <Text style={[typography.small, { color: colors.textMuted, flex: 1 }]}>
                Linking Google never changes your password. We only use it to confirm you own this
                account when you choose “Continue with Google”.
              </Text>
            </View>
          </Card>
        </>
      )}

      <BottomSheet
        visible={disconnectOpen}
        title="Disconnect Google"
        onClose={() => {
          if (!disconnect.isPending) setDisconnectOpen(false);
        }}
        footer={
          <View style={styles.actions}>
            <View style={{ flex: 1 }}>
              <Button
                label="Cancel"
                variant="secondary"
                disabled={disconnect.isPending}
                onPress={() => {
                  setDisconnectOpen(false);
                  setPassword('');
                }}
                fullWidth
              />
            </View>
            <View style={{ flex: 1 }}>
              <Button
                label="Disconnect"
                variant="danger"
                loading={disconnect.isPending}
                disabled={!canDisconnect}
                onPress={() => disconnect.mutate({ password })}
                fullWidth
              />
            </View>
          </View>
        }
      >
        {hasPassword ? (
          <>
            <Notice
              message="You will still be able to sign in with your email and password. Confirm with your password to remove Google."
              tone="warning"
            />
            <Input
              label="Password"
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoCapitalize="none"
              placeholder="Your account password"
            />
          </>
        ) : (
          <Notice
            message="Set a password before disconnecting Google, otherwise you would have no way to sign in."
            tone="warning"
          />
        )}
      </BottomSheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  methodRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  methodText: { flex: 1, gap: 2, minWidth: 0 },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: 999,
  },
  divider: { height: 1, marginVertical: spacing.xs },
  hintRow: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  actions: { flexDirection: 'row', gap: spacing.sm },
});
