import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowRight, BadgeCheck, Eye, EyeOff, LockKeyhole, MessageCircle, ShieldCheck, Wallet } from '@/src/components/icons';
import { Link, useLocalSearchParams, useRouter } from 'expo-router';
import { type ReactNode, useRef, useState } from 'react';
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
  const router = useRouter();
  const params = useLocalSearchParams<{ reset?: string; messageProviderId?: string }>();
  const theme = useTheme();
  const { colors } = theme;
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
      const tokens = await authApi.login(values);
      await signIn(tokens);
      const role = useAuthStore.getState().user?.role;
      if (role === 'PROVIDER') await useAppStore.getState().setActiveExperience('provider');
      router.replace(postAuthMessageRoute(role, params.messageProviderId));
    } catch (error) {
      const err = toApiError(error);
      const prefix =
        err.kind === 'network' || err.kind === 'timeout'
          ? 'Connection problem: '
          : err.kind === 'server'
            ? 'Server problem: '
            : '';
      setFormError(`${prefix}${err.message}`);
    } finally {
      submitInFlight.current = false;
    }
  };

  return (
    <Screen contentStyle={{ gap: theme.spacing.xl, paddingBottom: theme.spacing.xxl }}>
      <View style={[styles.hero, { backgroundColor: colors.primary }]}>
        <View
          style={[
            styles.heroOrb,
            { backgroundColor: colors.textOnPrimary, opacity: 0.08 },
          ]}
          importantForAccessibility="no-hide-descendants"
        />
        <View
          style={[
            styles.heroOrbSmall,
            { backgroundColor: colors.textOnPrimary, opacity: 0.06 },
          ]}
          importantForAccessibility="no-hide-descendants"
        />
        <View style={styles.heroContent}>
          <View style={[styles.heroBadge, { borderColor: colors.textOnPrimary }]}>
            <ShieldCheck size={14} color={colors.textOnPrimary} />
            <Text style={[typography.eyebrow, { color: colors.textOnPrimary }]}>BII LocalFinder</Text>
          </View>
          <Text style={[typography.h1, { color: colors.textOnPrimary }]}>Welcome back</Text>
          <Text style={[typography.body, styles.heroSubtitle, { color: colors.textOnPrimary }]}>
            Sign in to find or manage trusted local services.
          </Text>
          <View style={styles.heroPills}>
            <View style={[styles.heroPill, { borderColor: colors.textOnPrimary }]}>
              <BadgeCheck size={14} color={colors.textOnPrimary} />
              <Text style={[typography.caption, { color: colors.textOnPrimary }]}>Verified providers</Text>
            </View>
            <View style={[styles.heroPill, { borderColor: colors.textOnPrimary }]}>
              <MessageCircle size={14} color={colors.textOnPrimary} />
              <Text style={[typography.caption, { color: colors.textOnPrimary }]}>Clear quotes</Text>
            </View>
          </View>
        </View>
      </View>

      <Card variant="elevated" style={styles.formCard}>
        <View style={styles.formHeader}>
          <View style={[styles.formIcon, { backgroundColor: colors.primarySoft }]}>
            <LockKeyhole size={18} color={colors.primaryDark} />
          </View>
          <View style={styles.formHeaderText}>
            <Text style={[typography.h3, { color: colors.text }]}>Sign in securely</Text>
            <Text style={[typography.small, { color: colors.textMuted }]}>
              Use the email linked to your BII LocalFinder account.
            </Text>
          </View>
        </View>

        {params.reset === '1' ? (
          <Notice message="Password updated. You can sign in now." tone="success" />
        ) : null}

        <FormInput
          label="Email"
          control={control}
          name="email"
          error={errors.email?.message}
          autoCapitalize="none"
          keyboardType="email-address"
          placeholder="you@example.com"
        />
        <PasswordField
          label="Password"
          control={control}
          name="password"
          error={errors.password?.message}
          placeholder="Your password"
        />
        <Notice message={formError} tone="error" />
        <Link
          href="/forgot-password"
          style={[typography.small, styles.forgotLink, { color: colors.primaryDark }]}
        >
          Forgot password?
        </Link>
      </Card>

      <View style={styles.actions}>
        <Button
          label="Sign in"
          onPress={handleSubmit(onSubmit)}
          loading={isSubmitting}
          disabled={isSubmitting}
          fullWidth
          icon={<ArrowRight size={17} color={colors.textOnPrimary} />}
        />
        <GoogleAuthButton mode="login" messageProviderId={params.messageProviderId} onError={setFormError} />
        <Button
          label="Create an account"
          variant="secondary"
          onPress={() => router.push('/register')}
          disabled={isSubmitting}
          fullWidth
        />
      </View>

      <Card variant="muted" style={styles.trustCard}>
        <Text style={[typography.bodyStrong, { color: colors.text }]}>Why BII LocalFinder</Text>
        <TrustRow
          icon={<BadgeCheck size={17} color={colors.primaryDark} />}
          title="Verified providers"
          body="Work with identity-checked professionals."
        />
        <TrustRow
          icon={<MessageCircle size={17} color={colors.primaryDark} />}
          title="Transparent quotes"
          body="Compare prices before you commit."
        />
        <TrustRow
          icon={<Wallet size={17} color={colors.primaryDark} />}
          title="Direct payment"
          body="Pay the provider after the work is done."
        />
      </Card>
    </Screen>
  );
}

function TrustRow({ icon, title, body }: { icon: ReactNode; title: string; body: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.trustRow}>
      <View style={[styles.trustIcon, { backgroundColor: colors.surface }]}>{icon}</View>
      <View style={styles.trustText}>
        <Text style={[typography.bodyStrong, { color: colors.text }]}>{title}</Text>
        <Text style={[typography.small, { color: colors.textMuted }]}>{body}</Text>
      </View>
    </View>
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
          label={visible ? 'Hide password' : 'Show password'}
          variant="ghost"
          size={theme.hit.compact}
          onPress={() => setVisible((current) => !current)}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: {
    borderRadius: radius.xl,
    overflow: 'hidden',
    padding: spacing.lg,
  },
  heroOrb: {
    position: 'absolute',
    width: 190,
    height: 190,
    borderRadius: 95,
    right: -70,
    top: -80,
  },
  heroOrbSmall: {
    position: 'absolute',
    width: 130,
    height: 130,
    borderRadius: 65,
    left: -60,
    bottom: -70,
  },
  heroContent: {
    gap: spacing.sm,
  },
  heroBadge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  heroSubtitle: {
    maxWidth: 300,
  },
  heroPills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
  heroPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
  },
  formCard: {
    gap: spacing.md,
  },
  formHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.xs,
  },
  formIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  formHeaderText: {
    flex: 1,
    gap: spacing.xs,
  },
  forgotLink: {
    alignSelf: 'flex-end',
  },
  actions: {
    gap: spacing.md,
  },
  trustCard: {
    gap: spacing.md,
  },
  trustRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  trustIcon: {
    width: 34,
    height: 34,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trustText: {
    flex: 1,
    gap: 2,
  },
  passwordField: { position: 'relative' },
  passwordInput: { paddingRight: spacing.xxl },
  toggle: { position: 'absolute', right: spacing.xs, top: 30 },
});
