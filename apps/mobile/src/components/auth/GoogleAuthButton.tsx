import { useState } from 'react';
import { View } from 'react-native';
import { Text } from '@/src/components/ui/Typography';
import { Button } from '@/src/components/ui/Button';
import { authApi } from '@/src/services/api/endpoints/auth';
import { isGoogleSignInAvailable, signInWithGoogle } from '@/src/services/auth/google';
import { toApiError } from '@/src/services/api/errors';
import { useAppStore } from '@/src/stores/app.store';
import { useAuthStore } from '@/src/stores/auth.store';
import { CURRENT_TERMS_VERSION } from '@/src/constants/config';
import { useTheme } from '@/src/theme/ThemeProvider';
import { spacing, typography } from '@/src/theme/metrics';
import { useRouter } from 'expo-router';
import { postAuthMessageRoute } from '@/src/navigation/role-routes';

export function GoogleAuthButton({
  mode,
  role = 'CLIENT',
  termsAccepted = false,
  messageProviderId,
  onError,
}: {
  mode: 'login' | 'register';
  role?: 'CLIENT' | 'PROVIDER';
  termsAccepted?: boolean;
  messageProviderId?: string;
  onError?: (message: string) => void;
}) {
  const router = useRouter();
  const { colors } = useTheme();
  const signIn = useAuthStore((s) => s.signIn);
  const [loading, setLoading] = useState(false);
  const [inFlight, setInFlight] = useState(false);

  if (!isGoogleSignInAvailable()) return null;

  return (
    <View style={{ gap: spacing.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
        <View style={{ flex: 1, height: 1, backgroundColor: colors.border }} />
        <Text style={[typography.caption, { color: colors.textMuted }]}>or continue with</Text>
        <View style={{ flex: 1, height: 1, backgroundColor: colors.border }} />
      </View>
      <Button
        label="Continue with Google"
        variant="secondary"
        loading={loading}
        disabled={loading || inFlight}
        fullWidth
        onPress={async () => {
          if (inFlight) return;
          if (mode === 'register' && !termsAccepted) {
            onError?.('Accept the Terms and Conditions to create an account with Google.');
            return;
          }
          setInFlight(true);
          setLoading(true);
          try {
            const idToken = await signInWithGoogle();
            if (!idToken) return; // cancelled
            const tokens = await authApi.google({
              idToken,
              ...(mode === 'register'
                ? { role, termsAccepted: true as const, termsVersion: CURRENT_TERMS_VERSION }
                : {}),
            });
            await signIn(tokens);
            const currentRole = useAuthStore.getState().user?.role;
            if (currentRole === 'PROVIDER') await useAppStore.getState().setActiveExperience('provider');
            router.replace(postAuthMessageRoute(currentRole, mode === 'login' ? messageProviderId : undefined));
          } catch (error) {
            const err = toApiError(error);
            const prefix = err.kind === 'network' || err.kind === 'timeout' ? 'Connection problem: ' : err.kind === 'server' ? 'Server problem: ' : '';
            onError?.(`${prefix}${err.message}`);
          } finally {
            setLoading(false);
            setInFlight(false);
          }
        }}
      />
    </View>
  );
}
