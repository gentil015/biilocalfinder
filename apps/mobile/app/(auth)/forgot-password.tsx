import { useI18n } from '@/src/i18n';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useRouter } from 'expo-router';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { View } from 'react-native';
import { z } from 'zod';
import { AppScreenHeader } from '@/src/components/ui/AppScreenHeader';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { FormInput } from '@/src/components/ui/FormInput';
import { Notice } from '@/src/components/ui/Notice';
import { Screen } from '@/src/components/ui/Screen';
import { authApi } from '@/src/services/api/endpoints/auth';
import { toApiError } from '@/src/services/api/errors';
import { useTheme } from '@/src/theme/ThemeProvider';
import { typography } from '@/src/theme/metrics';
import { forgotPasswordSchema } from '@/src/utils/validation';

type Values = z.infer<typeof forgotPasswordSchema>;

export default function ForgotPasswordScreen() {
  const { t } = useI18n();
  const theme = useTheme();
  const { colors } = theme;
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  });

  return (
    <Screen contentStyle={{ gap: theme.spacing.xl, paddingBottom: theme.spacing.xxl }}>
      <AppScreenHeader
        eyebrow={t("ui.account-recovery")}
        title={t("ui.reset-your-password")}
        subtitle={t("ui.enter-your-email-and-we")}
      />

      <Card variant="elevated">
        <View style={{ gap: theme.spacing.md }}>
          <FormInput
            label={t("ui.email")}
            control={control}
            name="email"
            error={errors.email?.message}
            keyboardType="email-address"
            autoCapitalize="none"
          />
          <Notice message={error} tone="error" />
          <Button
            label={t("ui.send-reset-code")}
            loading={isSubmitting}
            disabled={isSubmitting}
            onPress={handleSubmit(async (values) => {
              setError(null);
              try {
                await authApi.requestPasswordReset(values.email);
                router.replace({ pathname: '/reset-password', params: { email: values.email } });
              } catch (caught) {
                setError(toApiError(caught).message);
              }
            })}
            fullWidth
          />
          <Link
            href="/login"
            style={[typography.small, { color: colors.primaryDark, textAlign: 'center' }]}
          >
            {t("ui.back-to-sign-in")}
          </Link>
        </View>
      </Card>
    </Screen>
  );
}
