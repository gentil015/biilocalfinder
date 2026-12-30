import { Image } from 'expo-image';
import { useI18n } from '@/src/i18n';
import { useLocalSearchParams, useRouter, Link } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/src/components/ui/Typography';
import { PageHero } from '@/src/components/layout/PageHero';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Notice } from '@/src/components/ui/Notice';
import { Screen } from '@/src/components/ui/Screen';
import { SegmentedControl, type SegmentOption } from '@/src/components/ui/SegmentedControl';
import { CURRENT_TERMS_VERSION, PRIVACY_URL, TERMS_URL } from '@/src/constants/config';
import { goOnAfterAuth } from '@/src/navigation/after-auth';
import { authApi } from '@/src/services/api/endpoints/auth';
import { toApiError } from '@/src/services/api/errors';
import { useAppStore } from '@/src/stores/app.store';
import { useAuthStore } from '@/src/stores/auth.store';
import { useTheme } from '@/src/theme/ThemeProvider';
import { radius, spacing, typography } from '@/src/theme/metrics';
import { Check, ShieldCheck } from '@/src/components/icons';


export default function CompleteGoogleScreen() {
  const { t, locale, setLocale } = useI18n();
  const roleOptions: SegmentOption<'CLIENT' | 'PROVIDER'>[] = [
    { label: t('auth.role.client'), value: 'CLIENT' },
    { label: t('auth.role.provider'), value: 'PROVIDER' },
  ];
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
      setError(t('auth.google.sessionExpired'));
      return;
    }
    if (!termsAccepted) {
      setError(t('auth.google.selectRoleTerms'));
      return;
    }
    if (role !== 'CLIENT' && role !== 'PROVIDER') {
      setError(t('auth.google.selectRole'));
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
      // A new account starts in English; keep the language this person is reading.
      await setLocale(locale);
      await signIn(tokens);
      const currentRole = useAuthStore.getState().user?.role;
      if (currentRole === 'PROVIDER') await useAppStore.getState().setActiveExperience('provider');
      goOnAfterAuth(
        router,
        currentRole,
        next.startsWith('messageProviderId:') ? { messageProviderId: next.replace('messageProviderId:', '') } : { redirect: next },
      );
    } catch (e: any) {
      if (e?.body?.code === 'GOOGLE_LINK_REQUIRED') {
        setError(t('auth.google.accountExists'));
        return;
      }
      const err = toApiError(e);
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen padded={false}>
      <PageHero picture={<Image source={require('../../assets/rooms/home.webp')} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="right" accessible={false} />} back={router.canGoBack()} eyebrow={t('ui.bii-localfinder')} title={t("ui.choose-your-role")} subtitle={`${email ? `Continue as ${email}. ` : ''}${t('ui.select-how-you-want-to')}`} />

      <View style={styles.body}>
      <Card variant="elevated" style={{ gap: spacing.md }}>
        {!token ? (
          <>
            <Notice message={t("ui.your-google-sign-in-session")} tone="warning" />
            <Button label={t("ui.continue-with-google")} onPress={() => router.replace('/(auth)/login' as never)} fullWidth />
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
                {t("ui.i-agree-to-the-bii")} <Text accessibilityRole="link" onPress={() => void Linking.openURL(TERMS_URL).catch(() => undefined)} style={{ color: colors.primaryDark, fontWeight: '600', textDecorationLine: 'underline' }}>{t("ui.terms-and-conditions")}</Text> {t("ui.and")} <Text accessibilityRole="link" onPress={() => void Linking.openURL(PRIVACY_URL).catch(() => undefined)} style={{ color: colors.primaryDark, fontWeight: '600', textDecorationLine: 'underline' }}>{t("ui.privacy-policy")}</Text> (v{CURRENT_TERMS_VERSION}).
              </Text>
            </Pressable>
            <Notice message={error} tone="error" />
            <Button label={t("language.continue")} onPress={submit} loading={loading} disabled={loading} fullWidth />
            <View style={[styles.secureNote, { backgroundColor: colors.primarySoft, borderColor: colors.border }]}>
              <ShieldCheck size={14} color={colors.primaryDark} />
              <Text style={[typography.caption, { color: colors.textSecondary, flex: 1 }]}>
                {t("ui.your-google-identity-was-verified")}
              </Text>
            </View>
          </>
        )}
      </Card>

      <View style={styles.footer}>
        <Text style={[typography.small, { color: colors.textMuted }]}>{t("ui.already-have-an-account")}</Text>
        <Link href="/login" style={[typography.button, { color: colors.primaryDark }]}>{t("ui.sign-in")}</Link>
      </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  // The form stands on the front hill.
  body: { gap: spacing.lg, paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl, paddingTop: spacing.lg },
  terms: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  checkbox: { width: 20, height: 20, borderRadius: 6, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  secureNote: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start', borderWidth: 1, borderRadius: radius.md, padding: spacing.md },
  footer: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: spacing.xs },
});
