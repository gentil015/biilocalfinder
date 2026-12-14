import { useI18n } from '@/src/i18n';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowRight, Eye, EyeOff, ShieldCheck } from '@/src/components/icons';
import { Link, useLocalSearchParams, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { type Control, type FieldPath, type FieldValues, useController, useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { Text } from '@/src/components/ui/Typography';
import { z } from 'zod';
import { GoogleAuthButton } from '@/src/components/auth/GoogleAuthButton';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { FormInput } from '@/src/components/ui/FormInput';
import { IconButton } from '@/src/components/ui/IconButton';
import { Input } from '@/src/components/ui/Input';
import { Notice } from '@/src/components/ui/Notice';
import { Screen } from '@/src/components/ui/Screen';
import { postAuthMessageRoute } from '@/src/navigation/role-routes';
import { authApi } from '@/src/services/api/endpoints/auth';
import { toApiError } from '@/src/services/api/errors';
import { useAppStore } from '@/src/stores/app.store';
import { useAuthStore } from '@/src/stores/auth.store';
import { useTheme } from '@/src/theme/ThemeProvider';
import { radius, spacing, typography } from '@/src/theme/metrics';
import { loginSchema } from '@/src/utils/validation';

type LoginValues = z.infer<typeof loginSchema>;

export default function LoginScreen() {
  const { t } = useI18n();
  const router = useRouter();
  const params = useLocalSearchParams<{ reset?: string; messageProviderId?: string; redirect?: string }>();
  const { colors } = useTheme();
  const signIn = useAuthStore((state) => state.signIn);
  const [formError, setFormError] = useState<string | null>(null);
  const submitInFlight = useRef(false);
  const {
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const onSubmit = async (values: LoginValues) => {
    if (submitInFlight.current) return;
    submitInFlight.current = true;
    setFormError(null);
    try {
      const identifier = values.email.trim();
      const isPhone = /^\+?[\d\s().-]{7,}$/.test(identifier) && !identifier.includes('@');
      const payload = isPhone
        ? { phone: identifier, password: values.password }
        : { email: identifier.toLowerCase(), password: values.password };
      const tokens = await authApi.login(payload as any);
      await signIn(tokens);
      const role = useAuthStore.getState().user?.role;
      if (role === 'PROVIDER') await useAppStore.getState().setActiveExperience('provider');
      const safeRedirect = params.redirect?.startsWith('/') && !params.redirect.startsWith('//')
        ? params.redirect
        : null;
      router.replace((safeRedirect ?? postAuthMessageRoute(role, params.messageProviderId)) as never);
    } catch (error) {
      const err = toApiError(error);
      const prefix =
        err.kind === 'network' || err.kind === 'timeout'
          ? t('auth.connectionProblem')
          : err.kind === 'server'
            ? t('auth.serverProblem')
            : '';
      setFormError(`${prefix}${err.message}`);
    } finally {
      submitInFlight.current = false;
    }
  };

  return (
    <Screen contentStyle={styles.content}>
      <View style={[styles.hero, { backgroundColor: colors.primary }]}>
        <View style={[styles.heroOrb, { backgroundColor: colors.textOnPrimary }]} importantForAccessibility="no-hide-descendants" />
        <View style={[styles.heroOrbSmall, { backgroundColor: colors.gold }]} importantForAccessibility="no-hide-descendants" />
        <View style={styles.heroContent}>
          <View style={[styles.heroBadge, { borderColor: 'rgba(255,255,255,0.28)', backgroundColor: 'rgba(255,255,255,0.08)' }]}>
            <ShieldCheck size={13} color={colors.gold} />
            <Text style={[typography.eyebrow, { color: colors.textOnPrimary }]}>{t("ui.bii-localfinder")}</Text>
          </View>
          <Text style={[typography.h1, { color: colors.textOnPrimary }]}>{t("ui.welcome-back")}</Text>
          <Text style={[typography.body, styles.heroSubtitle, { color: 'rgba(255,255,255,0.84)' }]}>
            {t("ui.sign-in-to-manage-your")}
          </Text>
        </View>
      </View>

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
          label={(t as any)('auth.emailOrPhone', { defaultValue: 'Email or phone number' })}
          control={control}
          name="email"
          error={errors.email?.message}
          autoCapitalize="none"
          keyboardType="default"
          placeholder={(t as any)('auth.emailOrPhonePlaceholder', { defaultValue: 'you@example.com or +2507...' })}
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
          icon={<ArrowRight size={17} color={colors.textOnPrimary} />}
        />
        <GoogleAuthButton mode="login" messageProviderId={params.messageProviderId} onError={setFormError} />
      </View>

      <View style={styles.footer}>
        <Text style={[typography.small, { color: colors.textMuted }]}>{t("ui.new-to-bii-localfinder")}</Text>
        <Link href="/register" style={[typography.small, { color: colors.primaryDark, fontWeight: '700' }]}>
          {t("ui.create-an-account")}
        </Link>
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
  const { t } = useI18n();
  const [visible, setVisible] = useState(false);
  const theme = useTheme();
  const { field } = useController<T>({ control, name });
  return (
    <View style={styles.passwordField}>
      <Input
        label={label}
        value={String(field.value ?? '')}
        onChangeText={field.onChange}
        onBlur={field.onBlur}
        error={error}
        placeholder={placeholder}
        hint={hint}
        secureTextEntry={!visible}
        containerStyle={styles.passwordInput}
      />
      <View style={styles.toggle}>
        <IconButton
          icon={visible ? <EyeOff size={18} /> : <Eye size={18} />}
          label={visible ? t("ui.hide-password") : t("ui.show-password")}
          variant="ghost"
          size={theme.hit.compact}
          onPress={() => setVisible((current) => !current)}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.lg, paddingBottom: spacing.xxl },
  hero: {
    borderRadius: radius.xl,
    overflow: 'hidden',
    padding: spacing.xl,
    marginTop: spacing.xs,
  },
  heroOrb: {
    position: 'absolute',
    width: 200,
    height: 200,
    borderRadius: 100,
    right: -70,
    top: -80,
    opacity: 0.08,
  },
  heroOrbSmall: {
    position: 'absolute',
    width: 120,
    height: 120,
    borderRadius: 60,
    left: -40,
    bottom: -60,
    opacity: 0.14,
  },
  heroContent: { gap: spacing.sm },
  heroBadge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: 6,
  },
  heroSubtitle: { maxWidth: 300, marginTop: 2 },
  formCard: { gap: spacing.md },
  formHeader: { gap: 2, marginBottom: spacing.xs },
  forgotLink: { alignSelf: 'flex-end', marginTop: -spacing.xs },
  actions: { gap: spacing.md },
  footer: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: spacing.xs },
  passwordField: { position: 'relative' },
  passwordInput: { paddingRight: spacing.xxl },
  toggle: { position: 'absolute', right: spacing.xs, top: 30 },
});
