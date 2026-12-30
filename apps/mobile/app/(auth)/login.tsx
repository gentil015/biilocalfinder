import { Image } from 'expo-image';
import { useI18n } from '@/src/i18n';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowRight } from '@/src/components/icons';
import { Link, useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { type Control, type FieldPath, type FieldValues, useController, useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/src/components/ui/Typography';
import { z } from 'zod';
import { AdminCodeStep, adminCodeRequest, type AdminCodeRequest } from '@/src/components/auth/AdminCodeStep';
import { GoogleAuthButton } from '@/src/components/auth/GoogleAuthButton';
import { PageHero } from '@/src/components/layout/PageHero';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { FormInput } from '@/src/components/ui/FormInput';
import { Input } from '@/src/components/ui/Input';
import { Notice } from '@/src/components/ui/Notice';
import { Screen } from '@/src/components/ui/Screen';
import { goOnAfterAuth } from '@/src/navigation/after-auth';
import { authApi } from '@/src/services/api/endpoints/auth';
import type { AuthTokens } from '@/src/types/api';
import { accountContact } from '@/src/utils/account-contact';
import { toApiError } from '@/src/services/api/errors';
import { useAppStore } from '@/src/stores/app.store';
import { useAuthStore } from '@/src/stores/auth.store';
import { useTheme } from '@/src/theme/ThemeProvider';
import { spacing, typography } from '@/src/theme/metrics';
import { loginSchema } from '@/src/utils/validation';

type LoginValues = z.infer<typeof loginSchema>;

export default function LoginScreen() {
  const { t } = useI18n();
  const router = useRouter();
  const params = useLocalSearchParams<{ reset?: string; messageProviderId?: string; redirect?: string }>();
  const { colors } = useTheme();
  const came = {
    ...(params.redirect ? { redirect: params.redirect } : {}),
    ...(params.messageProviderId ? { messageProviderId: params.messageProviderId } : {}),
  };
  const signIn = useAuthStore((state) => state.signIn);
  const [formError, setFormError] = useState<string | null>(null);
  const [codeRequest, setCodeRequest] = useState<AdminCodeRequest | null>(null);
  const submitInFlight = useRef(false);
  const {
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const enter = async (tokens: AuthTokens) => {
    await signIn(tokens);
    const role = useAuthStore.getState().user?.role;
    if (role === 'PROVIDER') await useAppStore.getState().setActiveExperience('provider');
    goOnAfterAuth(router, role, params);
  };

  const onSubmit = async (values: LoginValues) => {
    if (submitInFlight.current) return;
    submitInFlight.current = true;
    setFormError(null);
    try {
      await enter(await authApi.login({ ...accountContact(values.email), password: values.password }));
    } catch (error) {
      const request = adminCodeRequest(error);
      if (request) return setCodeRequest(request);
      const err = toApiError(error);
      const prefix =
        err.kind === 'network' || err.kind === 'timeout'
          ? t('auth.connectionProblem')
          : err.kind === 'server'
            ? t('auth.serverProblem')
            : '';
      setFormError(err.code === 'TOO_MANY_PASSWORDS' ? t('auth.tooManyPasswords') : `${prefix}${err.message}`);
    } finally {
      submitInFlight.current = false;
    }
  };

  return (
    <Screen padded={false}>
      <PageHero picture={<Image source={require('../../assets/rooms/home.webp')} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="right" accessible={false} />} back={router.canGoBack()} eyebrow={t('ui.bii-localfinder')} title={t("ui.welcome-back")} subtitle={t("ui.sign-in-to-manage-your")} />

      <View style={styles.body}>
      {codeRequest ? <AdminCodeStep request={codeRequest} onSession={enter} onBack={() => setCodeRequest(null)} /> : <>
      <Card variant="elevated" style={styles.formCard}>
        <View style={styles.formHeader}>
          <Text style={[typography.h3, { color: colors.text }]}>{t("ui.sign-in-to-your-account")}</Text>
          <Text style={[typography.small, { color: colors.textMuted }]}>
            {t("ui.enter-your-details-to-continue")}
          </Text>
        </View>

        {params.reset === '1' ? (
          <Notice message={t("ui.password-updated-you-can-sign")} tone="success" />
        ) : null}

        <FormInput
          label={t('auth.emailOrPhone')}
          control={control}
          name="email"
          error={errors.email?.message}
          autoCapitalize="none"
          keyboardType="default"
          placeholder={t('auth.emailOrPhonePlaceholder')}
        />
        <PasswordField
          label={t("ui.password")}
          control={control}
          name="password"
          error={errors.password?.message}
          placeholder={t("ui.your-password")}
        />
        <Link
          href="/forgot-password"
          style={[typography.small, styles.forgotLink, { color: colors.primaryDark }]}
        >
          {t("ui.forgot-password")}
        </Link>
        <Notice message={formError} tone="error" />
      </Card>

      <View style={styles.actions}>
        <Button
          label={t("ui.sign-in")}
          onPress={handleSubmit(onSubmit)}
          loading={isSubmitting}
          disabled={isSubmitting}
          fullWidth
          iconAfter icon={<ArrowRight size={17} />}
        />
        <GoogleAuthButton mode="login" messageProviderId={params.messageProviderId} redirect={params.redirect} onError={setFormError} onAdminCode={setCodeRequest} />
      </View>

      <View style={styles.footer}>
        <Text style={[typography.small, { color: colors.textMuted }]}>{t("ui.new-to-bii-localfinder")}</Text>
        <Link href={{ pathname: '/register', params: came }} style={[typography.button, { color: colors.primaryDark }]}>
          {t("ui.create-an-account")}
        </Link>
      </View>
      <Button label={t('core.lookFirst')} variant="ghost" size="sm" onPress={() => router.replace('/home')} />
      </>}
      </View>
    </Screen>
  );
}

function PasswordField<T extends FieldValues>({
  control,
  name,
  label,
  error,
  placeholder,
  hint,
}: {
  control: Control<T>;
  name: FieldPath<T>;
  label: string;
  error?: string;
  placeholder?: string;
  hint?: string;
}) {
  const { field } = useController<T>({ control, name });
  return (
    <Input
      label={label}
      value={String(field.value ?? '')}
      onChangeText={field.onChange}
      onBlur={field.onBlur}
      error={error}
      placeholder={placeholder}
      hint={hint}
      secureTextEntry
    />
  );
}

const styles = StyleSheet.create({
  // The form stands on the front hill.
  body: { gap: spacing.lg, paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl, paddingTop: spacing.lg },
  formCard: { gap: spacing.md },
  formHeader: { gap: 2, marginBottom: spacing.xs },
  forgotLink: { alignSelf: 'flex-end', marginTop: -spacing.xs },
  actions: { gap: spacing.md },
  footer: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: spacing.xs },
});
