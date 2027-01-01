import { useMutation } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { CheckCircle2 } from '@/src/components/icons';
import { PageHero } from '@/src/components/layout/PageHero';
import { Button } from '@/src/components/ui/Button';
import { Input } from '@/src/components/ui/Input';
import { Screen } from '@/src/components/ui/Screen';
import { EmptyState } from '@/src/components/ui/States';
import { Text } from '@/src/components/ui/Typography';
import { PRIVACY_URL } from '@/src/constants/config';
import { useI18n } from '@/src/i18n';
import { growthApi } from '@/src/services/api/endpoints/growth';
import { useTheme } from '@/src/theme/ThemeProvider';
import { spacing, typography } from '@/src/theme/metrics';

/** For someone who found nobody: they leave a number and we look for a person, or call the business they chose on Google Maps. */
export default function FindSomeoneScreen() {
  const params = useLocalSearchParams<{ need?: string; place?: string; googlePlaceId?: string; business?: string }>();
  const router = useRouter();
  const { t } = useI18n();
  const { colors } = useTheme();
  const [need, setNeed] = useState(params.need ?? '');
  const [place, setPlace] = useState(params.place ?? '');
  const [phone, setPhone] = useState('');
  const send = useMutation({ mutationFn: () => growthApi.findSomeone({ need: need.trim(), place: place.trim(), phone: phone.trim(), ...(params.googlePlaceId ? { googlePlaceId: params.googlePlaceId } : {}) }) });
  const complete = !!need.trim() && !!place.trim() && phone.replace(/\D/g, '').length >= 9;

  return (
    <Screen padded={false} contentStyle={styles.page}>
      <PageHero back title={params.business ?? t('someone.title')} subtitle={send.isSuccess ? undefined : t(params.business ? 'google.askBody' : 'someone.body')} />
      <View style={styles.body}>
        {send.isSuccess ? (
          <EmptyState icon={<CheckCircle2 size={28} />} title={t('someone.done')} message={t(params.business ? 'google.doneBody' : 'someone.doneBody', { phone: phone.trim() })} actionLabel={t('someone.back')} onAction={() => router.back()} />
        ) : (
          <>
            <Input label={t('someone.need')} value={need} onChangeText={setNeed} placeholder={t('someone.needHint')} maxLength={300} />
            <Input label={t('someone.place')} value={place} onChangeText={setPlace} placeholder="Kigali" maxLength={80} autoCapitalize="words" />
            <Input label={t('someone.phone')} value={phone} onChangeText={setPhone} placeholder="0788 123 456" maxLength={30} keyboardType="phone-pad" error={send.isError ? t('someone.failed') : undefined} />
            <Button label={t(params.business ? 'google.askSend' : 'someone.send')} disabled={!complete} loading={send.isPending} onPress={() => send.mutate()} fullWidth />
            <Text style={[typography.small, { color: colors.textMuted }]}>{t('someone.why')} <Text accessibilityRole="link" onPress={() => void Linking.openURL(PRIVACY_URL).catch(() => undefined)} style={[typography.small, { color: colors.textMuted, textDecorationLine: 'underline' }]}>{t('ui.privacy-policy')}</Text></Text>
          </>
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { paddingBottom: spacing.xxl },
  body: { padding: spacing.lg, gap: spacing.md },
});
