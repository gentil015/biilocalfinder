import { useI18n } from '@/src/i18n';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff } from '@/src/components/icons';
import { Link, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { type Control, type FieldPath, type FieldValues, useController, useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { z } from 'zod';
import { AppScreenHeader } from '@/src/components/ui/AppScreenHeader';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { FormInput } from '@/src/components/ui/FormInput';
import { IconButton } from '@/src/components/ui/IconButton';
import { Input } from '@/src/components/ui/Input';
import { Notice } from '@/src/components/ui/Notice';
import { Screen } from '@/src/components/ui/Screen';
import { authApi } from '@/src/services/api/endpoints/auth';
import { SUPPORT_PHONE } from '@/src/constants/config';
import { accountContact } from '@/src/utils/account-contact';
import { toApiError } from '@/src/services/api/errors';
import { useTheme } from '@/src/theme/ThemeProvider';
import { spacing, typography } from '@/src/theme/metrics';
import { resetPasswordSchema } from '@/src/utils/validation';

type Values = z.infer<typeof resetPasswordSchema>;

export default function ResetPasswordScreen() {
  const { t } = useI18n();
  const params = useLocalSearchParams<{ token?: string; code?: string; email?: string; noSms?: string }>();
  const router = useRouter();
  const theme = useTheme();
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const initialCode = params.code ?? params.token ?? '';
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { email: params.email ?? '', code: initialCode, newPassword: '', confirmPassword: '' },
  });

  const onSubmit = async (values: Values) => {
    setError(null);
    try {
      await authApi.resetPassword(accountContact(values.email), values.code, values.newPassword);
      setDone(true);
    } catch (caught) {
      setError(toApiError(caught).message);
    }
  };

  return (
    <Screen contentStyle={{ gap: theme.spacing.xl, paddingBottom: theme.spacing.xxl }}>
      <AppScreenHeader
        eyebrow={t("ui.account-recovery")}
        title={t("ui.choose-a-new-password")}
        subtitle={
          params.email
            ? t('core.codeSentTo', { contact: params.email })
            : t("ui.enter-the-6-digit-code-from-your-reset-email")
        }
      />

      {done ? (
        <Card variant="elevated">
          <Notice message={t("ui.password-updated-you-can-sign")} tone="success" />
          <Button
            label={t("ui.go-to-sign-in")}
            onPress={() => router.replace('/login?reset=1')}
            fullWidth
          />
        </Card>
      ) : (
        <Card variant="elevated">
          <View style={{ gap: theme.spacing.md }}>
            {params.noSms ? <Notice message={t('core.noSms', { phone: SUPPORT_PHONE })} tone="warning" /> : null}
            {params.email ? null : (
              <FormInput
                label={t('auth.emailOrPhone')}
                control={control}
                name="email"
                error={errors.email?.message}
                autoCapitalize="none"
                autoComplete="username"
                placeholder={t('auth.emailOrPhonePlaceholder')}
              />
            )}
            <FormInput
              label={t("ui.reset-code")}
              control={control}
              name="code"
              error={errors.code?.message}
              keyboardType="number-pad"
              autoCapitalize="none"
              maxLength={6}
              textContentType="oneTimeCode"
              placeholder="123456"
              hint={t("ui.use-the-6-digit-code")}
            />
            <PasswordField
              label={t("ui.new-password")}
              control={control}
              name="newPassword"
              error={errors.newPassword?.message}
              hint={t("ui.at-least-8-characters")}
            />
            <PasswordField
              label={t("ui.confirm-password")}
              control={control}
              name="confirmPassword"
              error={errors.confirmPassword?.message}
            />
            <Notice message={error} tone="error" />
            <Button
              label={t("ui.update-password")}
              onPress={handleSubmit(onSubmit)}
              loading={isSubmitting}
              disabled={isSubmitting}
              fullWidth
            />
            <Link
              href="/forgot-password"
              style={[typography.small, { color: theme.colors.primaryDark, textAlign: 'center' }]}
            >
              {t("ui.request-a-new-code")}
            </Link>
          </View>
        </Card>
      )}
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
          label={visible ? t("ui.hide-password-3") : t("ui.show-password-3")}
          variant="ghost"
          size={theme.hit.compact}
          onPress={() => setVisible((current) => !current)}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  passwordField: { position: 'relative' },
  passwordInput: { paddingRight: spacing.xxl },
  toggle: { position: 'absolute', right: spacing.xs, top: 30 },
});
