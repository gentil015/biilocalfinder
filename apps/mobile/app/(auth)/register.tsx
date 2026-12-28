import { Image } from 'expo-image';
import { useI18n } from '@/src/i18n';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowRight, Check, Eye, EyeOff, LockKeyhole, UserRound } from '@/src/components/icons';
import { Link, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import {
  type Control,
  type FieldPath,
  type FieldValues,
  useController,
  useForm,
} from 'react-hook-form';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/src/components/ui/Typography';
import { z } from 'zod';
import { PageHero } from '@/src/components/layout/PageHero';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { FormInput } from '@/src/components/ui/FormInput';
import { GoogleAuthButton } from '@/src/components/auth/GoogleAuthButton';
import { IconButton } from '@/src/components/ui/IconButton';
import { Input } from '@/src/components/ui/Input';
import { Notice } from '@/src/components/ui/Notice';
import { Screen } from '@/src/components/ui/Screen';
import { SegmentedControl, type SegmentOption } from '@/src/components/ui/SegmentedControl';
import { CURRENT_TERMS_VERSION, PRIVACY_URL, TERMS_URL } from '@/src/constants/config';
import { goOnAfterAuth } from '@/src/navigation/after-auth';
import { growthApi } from '@/src/services/api/endpoints/growth';
import { authApi } from '@/src/services/api/endpoints/auth';
import { toApiError } from '@/src/services/api/errors';
import { useAppStore } from '@/src/stores/app.store';
import { useAuthStore } from '@/src/stores/auth.store';
import { useTheme } from '@/src/theme/ThemeProvider';
import { radius, spacing, typography } from '@/src/theme/metrics';
import { registerFormSchema } from '@/src/utils/validation';

type RegisterValues = z.infer<typeof registerFormSchema>;

export default function RegisterScreen() {
  const { t } = useI18n();
  const roleOptions: SegmentOption<'CLIENT' | 'PROVIDER'>[] = [
    { label: t('auth.role.client'), value: 'CLIENT' },
    { label: t('auth.role.provider'), value: 'PROVIDER' },
  ];
  const router = useRouter();
  const { role: asked, ...came } = useLocalSearchParams<{ redirect?: string; messageProviderId?: string; role?: string }>();
  const theme = useTheme();
  const { colors } = theme;
  const signIn = useAuthStore((state) => state.signIn);
  const [formError, setFormError] = useState<string | null>(null);
  const [showCode, setShowCode] = useState(false);
  const [friendCode, setFriendCode] = useState('');
  const [showPhone, setShowPhone] = useState(false);
  const {
    handleSubmit,
    control,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerFormSchema),
    defaultValues: {
      firstName: '',
      lastName: '',
      email: '',
      phone: '',
      countryCode: 'RW',
      password: '',
      role: asked === 'PROVIDER' ? 'PROVIDER' : 'CLIENT',
      termsAccepted: false,
    },
  });
  const termsField = useController({ control, name: 'termsAccepted' });
  const roleField = useController({ control, name: 'role' });

  const onSubmit = async (values: RegisterValues) => {
    setFormError(null);
    try {
      const tokens = await authApi.register({
        ...values,
        phone: values.phone || undefined,
        countryCode: (values.countryCode || 'RW').toUpperCase(),
        termsAccepted: true,
        termsVersion: CURRENT_TERMS_VERSION,
      });
      await signIn(tokens);
      // The account exists now; a wrong code must not stop the sign-up.
      if (friendCode.trim()) await growthApi.useCode(friendCode).catch(() => undefined);
      const currentUser = useAuthStore.getState().user;
      const role = currentUser?.role;
      if (role === 'PROVIDER') await useAppStore.getState().setActiveExperience('provider');
      if (currentUser?.emailVerified === false) router.replace({ pathname: '/verify-email', params: came });
      else goOnAfterAuth(router, role, came);
    } catch (error) {
      setFormError(toApiError(error).message);
    }
  };

  const isProvider = roleField.field.value === 'PROVIDER';

  return (
    <Screen padded={false}>
      <PageHero picture={<Image source={require('../../assets/rooms/home.webp')} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="right" accessible={false} />} back={router.canGoBack()} eyebrow={t('ui.bii-localfinder')} title={t("ui.create-your-account")} subtitle={t("ui.join-a-trusted-marketplace-where")} />

      <View style={styles.body}>
      <Card variant="elevated" style={styles.formCard}>
        <View style={styles.sectionHead}>
          <View style={[styles.sectionIcon, { backgroundColor: colors.primarySoft }]}>
            <UserRound size={18} color={colors.primaryDark} />
          </View>
          <View style={styles.sectionHeadText}>
            <Text style={[typography.h3, { color: colors.text }]}>{t("ui.get-started")}</Text>
            <Text style={[typography.small, { color: colors.textMuted }]}>
              {isProvider
                ? t("ui.create-a-provider-account-to-reach-customers")
                : t("ui.create-a-customer-account-to-find-trusted-lo")}
            </Text>
          </View>
        </View>

        <SegmentedControl
          options={roleOptions}
          value={roleField.field.value}
          onChange={roleField.field.onChange}
        />

        <View style={styles.nameRow}>
          <View style={styles.nameField}>
            <FormInput label={t("ui.first-name")} control={control} name="firstName" error={errors.firstName?.message} placeholder={t("ui.john")} />
          </View>
          <View style={styles.nameField}>
            <FormInput label={t("ui.last-name")} control={control} name="lastName" error={errors.lastName?.message} placeholder={t("ui.doe")} />
          </View>
        </View>
        <FormInput
          label={t("ui.email")}
          control={control}
          name="email"
          error={errors.email?.message}
          autoCapitalize="none"
          keyboardType="email-address"
          placeholder={t("ui.you-example-com")}
        />
        <PasswordField
          label={t("ui.password")}
          control={control}
          name="password"
          error={errors.password?.message}
          hint={t("ui.use-at-least-8-characters")}
          placeholder={t("ui.create-a-password")}
        />
        <Pressable onPress={() => setShowPhone((v) => !v)} accessibilityRole="button">
          <Text style={[typography.small, { color: colors.primaryDark, fontWeight: '700' }]}>
            {showPhone ? t('auth.hidePhone') : t('auth.addPhone')}
          </Text>
        </Pressable>
        {showPhone ? (
          <View style={{ gap: spacing.md }}>
            <FormInput
              label={t('auth.countryCode')}
              control={control}
              name="countryCode"
              error={(errors as any).countryCode?.message}
              autoCapitalize="characters"
              placeholder="RW"
              optional
            />
            <FormInput
              label={t("ui.phone")}
              control={control}
              name="phone"
              error={errors.phone?.message}
              keyboardType="phone-pad"
              placeholder={t("common.optional")}
              optional
            />
          </View>
        ) : null}
        {showCode ? (
          <Input label={t('invite.friendCode')} value={friendCode} onChangeText={setFriendCode} autoCapitalize="none" maxLength={32} optional />
        ) : (
          <Pressable onPress={() => setShowCode(true)} accessibilityRole="button">
            <Text style={[typography.small, { color: colors.primaryDark, fontWeight: '700' }]}>{t('invite.have')}</Text>
          </Pressable>
        )}
      </Card>

      <Card variant="muted" style={styles.termsCard}>
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: termsField.field.value }}
          onPress={() => termsField.field.onChange(!termsField.field.value)}
          style={styles.terms}
        >
          <View
            style={[
              styles.checkbox,
              {
                borderColor: termsField.field.value ? colors.primary : colors.borderStrong,
                backgroundColor: termsField.field.value ? colors.primary : colors.surface,
              },
            ]}
          >
            {termsField.field.value ? <Check size={14} color={colors.textOnPrimary} /> : null}
          </View>
          <Text style={[typography.small, { color: colors.textSecondary, flex: 1 }]}>
            {t("ui.i-agree-to-the-bii")} <Text accessibilityRole="link" onPress={() => void Linking.openURL(TERMS_URL).catch(() => undefined)} style={{ color: colors.primaryDark, fontWeight: '600', textDecorationLine: 'underline' }}>{t("ui.terms-and-conditions")}</Text> {t("ui.and")} <Text accessibilityRole="link" onPress={() => void Linking.openURL(PRIVACY_URL).catch(() => undefined)} style={{ color: colors.primaryDark, fontWeight: '600', textDecorationLine: 'underline' }}>{t("ui.privacy-policy")}</Text> (v{CURRENT_TERMS_VERSION}).
          </Text>
        </Pressable>
        <Notice message={errors.termsAccepted?.message ?? null} tone="warning" />
      </Card>

      <Notice message={formError} tone="error" />

      <View style={styles.actions}>
        <Button
          label={t("ui.create-account")}
          onPress={handleSubmit(onSubmit)}
          loading={isSubmitting}
          disabled={isSubmitting}
          fullWidth
          iconAfter icon={<ArrowRight size={17} />}
        />
        <GoogleAuthButton
          mode="register"
          role={roleField.field.value}
          termsAccepted={termsField.field.value}
          {...came}
          onError={setFormError}
        />
      </View>

      <View style={styles.footer}>
        <Text style={[typography.small, { color: colors.textMuted }]}>{t("ui.already-have-an-account")}</Text>
        <Link href={{ pathname: '/login', params: came }} style={[typography.button, { color: colors.primaryDark }]}>
          {t("ui.sign-in")}
        </Link>
      </View>

      <View style={[styles.secureNote, { backgroundColor: colors.primarySoft, borderColor: colors.border }]}>
        <LockKeyhole size={14} color={colors.primaryDark} />
        <Text style={[typography.caption, { color: colors.textSecondary, flex: 1 }]}>
          {t("ui.your-details-are-used-to")}
        </Text>
      </View>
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
      />
      <View style={styles.toggle}>
        <IconButton
          icon={visible ? <EyeOff size={18} /> : <Eye size={18} />}
          label={visible ? t("ui.hide-password-2") : t("ui.show-password-2")}
          variant="ghost"
          size={theme.hit.compact}
          onPress={() => setVisible((current) => !current)}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // The form stands on the front hill.
  body: { gap: spacing.lg, paddingHorizontal: spacing.lg, paddingBottom: spacing.xxl, paddingTop: spacing.lg },
  formCard: { gap: spacing.md },
  sectionHead: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md, marginBottom: spacing.xs },
  sectionIcon: { width: 42, height: 42, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  sectionHeadText: { flex: 1, gap: 2 },
  nameRow: { flexDirection: 'row', gap: spacing.sm },
  nameField: { flex: 1, minWidth: 0 },
  termsCard: { gap: spacing.sm },
  terms: { flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' },
  checkbox: {
    width: 22,
    height: 22,
    borderRadius: radius.sm - 2,
    borderWidth: 1,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    marginTop: 1,
  },
  actions: { gap: spacing.md },
  footer: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: spacing.xs },
  secureNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  passwordField: { position: 'relative' },
  toggle: { position: 'absolute', right: spacing.sm, top: 40 },
});
