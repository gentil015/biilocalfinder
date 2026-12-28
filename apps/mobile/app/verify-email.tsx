import { useI18n } from '@/src/i18n';
import { zodResolver } from '@hookform/resolvers/zod';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { View } from 'react-native';
import { z } from 'zod';
import { AppScreenHeader } from '@/src/components/ui/AppScreenHeader';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { FormInput } from '@/src/components/ui/FormInput';
import { Notice } from '@/src/components/ui/Notice';
import { Screen } from '@/src/components/ui/Screen';
import { goOnAfterAuth } from '@/src/navigation/after-auth';
import { authApi } from '@/src/services/api/endpoints/auth';
import { toApiError } from '@/src/services/api/errors';
import { useAppStore } from '@/src/stores/app.store';
import { useAuthStore } from '@/src/stores/auth.store';
import { useTheme } from '@/src/theme/ThemeProvider';
import { otpSchema } from '@/src/utils/validation';

type Values = z.infer<typeof otpSchema>;

export default function VerifyEmailScreen() {
  const { t } = useI18n();
  const router = useRouter();
  const { redirect, messageProviderId } = useLocalSearchParams<{ redirect?: string; messageProviderId?: string }>();
  const theme = useTheme();
  const user = useAuthStore((state) => state.user);
  const authStatus = useAuthStore((state) => state.status);
  const [codeSent, setCodeSent] = useState(false);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const requested = useRef(false);
  const sendingRef = useRef(false);
  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(otpSchema),
    defaultValues: { code: '' },
  });

  const finish = useCallback(async () => {
    const role = useAuthStore.getState().user?.role;
    if (role === 'PROVIDER') await useAppStore.getState().setActiveExperience('provider');
    goOnAfterAuth(router, role, { redirect, messageProviderId });
  }, [messageProviderId, redirect, router]);

  const requestCode = useCallback(async () => {
    if (sendingRef.current) return;
    sendingRef.current = true;
    setSending(true);
    setMessage(null);
    try {
      await authApi.requestContactCode('EMAIL');
      setCodeSent(true);
    } catch (error) {
      setMessage(toApiError(error).message);
    } finally {
      sendingRef.current = false;
      setSending(false);
    }
  }, []);

  useEffect(() => {
    if (authStatus === 'anonymous') {
      router.replace('/login');
    }
  }, [authStatus, router]);

  useEffect(() => {
    if (authStatus !== 'authenticated' || requested.current) return;
    requested.current = true;
    if (useAuthStore.getState().user?.emailVerified === true) {
      void finish();
      return;
    }
    void requestCode();
  }, [authStatus, finish, requestCode]);

  const confirm = async (values: Values) => {
    setMessage(null);
    try {
      await authApi.confirmContactCode('EMAIL', values.code);
      await useAuthStore.getState().refreshUser();
      await finish();
    } catch (error) {
      setMessage(toApiError(error).message);
    }
  };

  return (
    <Screen contentStyle={{ gap: theme.spacing.xl, paddingBottom: theme.spacing.xxl }}>
      <AppScreenHeader
        eyebrow={t("ui.one-last-step")}
        title={t("ui.verify-your-email")}
        subtitle={
          user?.email
            ? `We sent a 6-digit code to ${user.email}. Enter it below to finish setting up your account.`
            : t("ui.we-sent-a-6-digit-code-to-your-email-address")
        }
      />

      <Card variant="elevated">
        <View style={{ gap: theme.spacing.md }}>
          <FormInput
            label="6-digit email code"
            control={control}
            name="code"
            error={errors.code?.message}
            keyboardType="number-pad"
            autoCapitalize="none"
          />
          <Notice message={errors.code?.message ?? null} tone="warning" />
          <Notice message={message} tone="error" />
          <Button
            label={t("ui.verify-email")}
            onPress={handleSubmit(confirm)}
            loading={isSubmitting}
            disabled={isSubmitting || !codeSent}
            fullWidth
          />
          <Button
            label={codeSent ? t("ui.resend-code") : t("ui.send-code")}
            variant="secondary"
            onPress={() => void requestCode()}
            loading={sending}
            disabled={sending}
            fullWidth
          />
        </View>
      </Card>

      <Button label={t("ui.skip-for-now")} variant="ghost" onPress={() => void finish()} fullWidth />
    </Screen>
  );
}
