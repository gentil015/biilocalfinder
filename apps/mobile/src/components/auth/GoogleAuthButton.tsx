import { useI18n } from '@/src/i18n';
import { useState } from 'react';
import { View } from 'react-native';
import { Text } from '@/src/components/ui/Typography';
import { adminCodeRequest, type AdminCodeRequest } from '@/src/components/auth/AdminCodeStep';
import { Button } from '@/src/components/ui/Button';
import { Input } from '@/src/components/ui/Input';
import { authApi, type GoogleAuthResult } from '@/src/services/api/endpoints/auth';
import { isGoogleSignInAvailable, signInWithGoogle } from '@/src/services/auth/google';
import { toApiError } from '@/src/services/api/errors';
import { useAppStore } from '@/src/stores/app.store';
import { useAuthStore } from '@/src/stores/auth.store';
import { CURRENT_TERMS_VERSION } from '@/src/constants/config';
import { useTheme } from '@/src/theme/ThemeProvider';
import { spacing, typography } from '@/src/theme/metrics';
import { useRouter } from 'expo-router';
import { goOnAfterAuth, safePath } from '@/src/navigation/after-auth';

export function GoogleAuthButton({
  mode,
  role = 'CLIENT',
  termsAccepted = false,
  messageProviderId,
  redirect,
  onError,
  onAdminCode,
}: {
  mode: 'login' | 'register';
  role?: 'CLIENT' | 'PROVIDER';
  termsAccepted?: boolean;
  messageProviderId?: string;
  redirect?: string;
  onError?: (message: string) => void;
  /** Only the login screen has the place to type the code. */
  onAdminCode?: (request: AdminCodeRequest) => void;
}) {
  const { t, locale, setLocale } = useI18n();
  const router = useRouter();
  const { colors } = useTheme();
  const signIn = useAuthStore((s) => s.signIn);
  const [loading, setLoading] = useState(false);
  const [inFlight, setInFlight] = useState(false);
  const [pendingLink, setPendingLink] = useState<{ idToken: string; email: string } | null>(null);
  const [linkPassword, setLinkPassword] = useState('');

  if (!isGoogleSignInAvailable()) return null;

  const finishSignIn = async (tokens: { accessToken: string; refreshToken: string; csrfToken?: string }) => {
    // A new account starts in English; keep the language this person is reading.
    if (mode === 'register') await setLocale(locale);
    await signIn(tokens);
    const currentRole = useAuthStore.getState().user?.role;
    if (currentRole === 'PROVIDER') await useAppStore.getState().setActiveExperience('provider');
    goOnAfterAuth(router, currentRole, { redirect, messageProviderId });
  };

  return (
    <View style={{ gap: spacing.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
        <View style={{ flex: 1, height: 1, backgroundColor: colors.border }} />
        <Text style={[typography.caption, { color: colors.textMuted }]}>{t("ui.or-continue-with")}</Text>
        <View style={{ flex: 1, height: 1, backgroundColor: colors.border }} />
      </View>
      <Button
        label={t("ui.continue-with-google")}
        variant="secondary"
        loading={loading}
        disabled={loading || inFlight}
        fullWidth
        onPress={async () => {
          if (inFlight) return;
          // New Google users can accept terms during onboarding; don't block here.
          setInFlight(true);
          setLoading(true);
          let idToken: string | null = null;
          try {
            idToken = await signInWithGoogle();
            if (!idToken) return; // cancelled
            const result = await authApi.google({
              idToken,
              ...(mode === 'register' ? { role } : {}),
              ...(mode === 'register' && termsAccepted
                ? { termsAccepted: true as const, termsVersion: CURRENT_TERMS_VERSION }
                : {}),
            });
            if (result && typeof result === 'object' && 'requiresOnboarding' in result && (result as any).requiresOnboarding) {
              const pending = result as Extract<GoogleAuthResult, { requiresOnboarding: true }>;
              router.replace({
                pathname: '/(auth)/complete-google',
                params: {
                  token: pending.onboardingToken,
                  email: pending.email ?? '',
                  firstName: pending.firstName ?? '',
                  lastName: pending.lastName ?? '',
                  role: mode === 'register' ? role : '',
                  next: safePath(redirect) ?? (messageProviderId ? `messageProviderId:${messageProviderId}` : ''),
                },
              } as never);
              return;
            }
            await finishSignIn(result as any);
          } catch (error: any) {
            const codeRequest = adminCodeRequest(error);
            if (codeRequest && onAdminCode) return onAdminCode(codeRequest);
            const body = error?.body;
            if (idToken && body?.code === 'GOOGLE_LINK_REQUIRED' && typeof body?.email === 'string') {
              // Keep the Google ID token only in memory for this explicit confirmation step.
              setPendingLink({ idToken, email: body.email });
              onError?.(t('auth.google.accountExistsLink'));
              return;
            }
            // Compatibility fallback for older deployed API.
            const err = toApiError(error);
            const msg = (err.message || '').toLowerCase();
            if (idToken && (msg.includes('select an account type') || msg.includes('terms and conditions'))) {
              router.replace({ pathname: '/(auth)/complete-google', params: { token: '', email: '', needsGoogleRetry: '1' } } as never);
              onError?.(t('auth.google.retryTerms'));
              return;
            }
            const prefix = err.kind === 'network' || err.kind === 'timeout' ? t("ui.connection-problem") : err.kind === 'server' ? t("ui.server-problem") : '';
            onError?.(`${prefix}${err.message}`);
          } finally {
            setLoading(false);
            setInFlight(false);
          }
        }}
      />

      {pendingLink ? (
        <View style={{ gap: spacing.sm, padding: spacing.md, borderWidth: 1, borderColor: colors.border, borderRadius: 12, backgroundColor: colors.surface }}>
          <Text style={[typography.bodyStrong, { color: colors.text }]}>{t("ui.link-google-to-your-existing")}</Text>
          <Text style={[typography.small, { color: colors.textMuted }]}>
            {t("ui.an-account-for")} {pendingLink.email} {t("ui.already-exists-enter-your-bii")}
          </Text>
          <Input
            label={t("ui.password")}
            value={linkPassword}
            onChangeText={setLinkPassword}
            secureTextEntry
            autoCapitalize="none"
            placeholder={t("ui.your-account-password")}
          />
          <View style={{ flexDirection: 'row', gap: spacing.sm }}>
            <View style={{ flex: 1 }}>
              <Button
                label={t("ui.confirm-and-link")}
                loading={loading}
                disabled={loading || !linkPassword}
                fullWidth
                onPress={async () => {
                  if (!linkPassword) return;
                  setLoading(true);
                  try {
                    const tokens = await authApi.googleLink({ idToken: pendingLink.idToken, password: linkPassword });
                    setPendingLink(null);
                    setLinkPassword('');
                    await finishSignIn(tokens);
                  } catch (error) {
                    const codeRequest = adminCodeRequest(error);
                    if (codeRequest && onAdminCode) return onAdminCode(codeRequest);
                    const err = toApiError(error);
                    onError?.(err.message);
                  } finally {
                    setLoading(false);
                  }
                }}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Button
                label={t("messaging.cancel")}
                variant="secondary"
                disabled={loading}
                fullWidth
                onPress={() => {
                  setPendingLink(null);
                  setLinkPassword('');
                }}
              />
            </View>
          </View>
        </View>
      ) : null}
    </View>
  );
}
