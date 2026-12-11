import { useLocalSearchParams, useRouter, Link } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/src/components/ui/Typography';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Notice } from '@/src/components/ui/Notice';
import { Screen } from '@/src/components/ui/Screen';
import { SegmentedControl, type SegmentOption } from '@/src/components/ui/SegmentedControl';
import { CURRENT_TERMS_VERSION } from '@/src/constants/config';
import { postAuthMessageRoute, postAuthRouteForRole } from '@/src/navigation/role-routes';
import { authApi } from '@/src/services/api/endpoints/auth';
import { toApiError } from '@/src/services/api/errors';
import { useAppStore } from '@/src/stores/app.store';
import { useAuthStore } from '@/src/stores/auth.store';
import { useTheme } from '@/src/theme/ThemeProvider';
import { radius, spacing, typography } from '@/src/theme/metrics';
import { Check, ShieldCheck, Sparkles, UserRound } from '@/src/components/icons';


const roleOptions: SegmentOption<'CLIENT' | 'PROVIDER'>[] = [
  { label: 'I need a service', value: 'CLIENT' },
  { label: 'I offer services', value: 'PROVIDER' },
];

export default function CompleteGoogleScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ token?: string; email?: string; next?: string; role?: string }>();
  const { colors } = useTheme();
  const signIn = useAuthStore((s) => s.signIn);
  const initialRole = params.role === 'PROVIDER' ? 'PROVIDER' : 'CLIENT';
  const [role, setRole] = useState<'CLIENT' | 'PROVIDER'>(initialRole);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const token = typeof params.token === 'string' ? params.token : '';
  const email = typeof params.email === 'string' ? params.email : '';
  const next = typeof params.next === 'string' ? params.next : '';

  const submit = async () => {
    setError(null);
    if (!token) {
      setError('Your Google sign-in session expired. Please continue with Google again.');
      return;
    }
    if (!termsAccepted) {
      setError('Please select a role and accept the Terms and Conditions to continue.');
      return;
    }
    if (role !== 'CLIENT' && role !== 'PROVIDER') {
      setError('Please select a role to continue.');
      return;
    }
    setLoading(true);
    try {
      const tokens = await authApi.googleComplete({
        onboardingToken: token,
        role,
        termsAccepted: true,
        termsVersion: CURRENT_TERMS_VERSION,
        countryCode: 'RW',
      });
      await signIn(tokens);
      const currentRole = useAuthStore.getState().user?.role;
      if (currentRole === 'PROVIDER') await useAppStore.getState().setActiveExperience('provider');
      if (next.startsWith('messageProviderId:')) {
        router.replace(postAuthMessageRoute(currentRole, next.replace('messageProviderId:', '')) as never);
        return;
      }
      router.replace(postAuthRouteForRole(currentRole) as never);
    } catch (e: any) {
      if (e?.body?.code === 'GOOGLE_LINK_REQUIRED') {
        setError('An account with this email already exists. Go back to sign in and use Google, then confirm your password to link the account.');
        return;
      }
      const err = toApiError(e);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen contentStyle={styles.content}>
      <View style={[styles.hero, { backgroundColor: colors.primary }]}>
        <View style={styles.heroContent}>
          <View style={[styles.heroBadge, { borderColor: 'rgba(255,255,255,0.28)', backgroundColor: 'rgba(255,255,255,0.08)' }]}>
            <Sparkles size={13} color={colors.gold} />
            <Text style={[typography.eyebrow, { color: colors.textOnPrimary }]}>BII LocalFinder</Text>
          </View>
          <Text style={[typography.h1, { color: colors.textOnPrimary }]}>Choose your role</Text>
          <Text style={[typography.body, { color: 'rgba(255,255,255,0.84)', maxWidth: 320 }]}>
            {email ? `Continue as ${email}. ` : ''}Select how you want to use BII LocalFinder before your account is created.
          </Text>
        </View>
      </View>

      <Card variant="elevated" style={{ gap: spacing.md }}>
        {!token ? (
          <>
            <Notice message="Your Google sign-in session is missing or expired. Please continue with Google again to choose your role and accept the Terms." tone="warning" />
            <Button label="Continue with Google" onPress={() => router.replace('/(auth)/login' as never)} fullWidth />
          </>
        ) : (
          <>
            <SegmentedControl options={roleOptions} value={role} onChange={setRole} />
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: termsAccepted }}
              onPress={() => setTermsAccepted((v) => !v)}
              style={styles.terms}
            >
              <View style={[styles.checkbox, { borderColor: termsAccepted ? colors.primary : colors.borderStrong, backgroundColor: termsAccepted ? colors.primary : colors.surface }]}>
                {termsAccepted ? <Check size={14} color={colors.textOnPrimary} /> : null}
              </View>
              <Text style={[typography.small, { color: colors.textSecondary, flex: 1 }]}>
                I agree to the BII LocalFinder <Text style={{ color: colors.primaryDark, fontWeight: '600' }}>Terms and Conditions</Text> and <Text style={{ color: colors.primaryDark, fontWeight: '600' }}>Privacy Policy</Text> (v{CURRENT_TERMS_VERSION}).
              </Text>
            </Pressable>
            <Notice message={error} tone="error" />
            <Button label="Continue" onPress={submit} loading={loading} disabled={loading} fullWidth />
            <View style={[styles.secureNote, { backgroundColor: colors.primarySoft, borderColor: colors.border }]}>
              <ShieldCheck size={14} color={colors.primaryDark} />
              <Text style={[typography.caption, { color: colors.textSecondary, flex: 1 }]}>
                Your Google identity was verified. No admin role can be self-selected and no duplicate account will be created.
              </Text>
            </View>
          </>
        )}
      </Card>

      <View style={styles.footer}>
        <Text style={[typography.small, { color: colors.textMuted }]}>Already have an account?</Text>
        <Link href="/login" style={[typography.small, { color: colors.primaryDark, fontWeight: '700' }]}>Sign in</Link>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.lg, paddingBottom: spacing.xxl },
  hero: { borderRadius: radius.xl, overflow: 'hidden', padding: spacing.xl, marginTop: spacing.xs },
  heroContent: { gap: spacing.sm },
  heroBadge: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: spacing.xs, borderWidth: 1, borderRadius: radius.pill, paddingHorizontal: spacing.sm + 2, paddingVertical: 6 },
  terms: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  checkbox: { width: 20, height: 20, borderRadius: 6, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  secureNote: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start', borderWidth: 1, borderRadius: radius.md, padding: spacing.md },
  footer: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: spacing.xs },
});
