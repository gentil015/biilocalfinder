import { useMutation, useQuery } from '@tanstack/react-query';
import * as Clipboard from 'expo-clipboard';
import { Redirect } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Copy, MessageCircle, Upload } from '@/src/components/icons';
import { HeroStat, HeroStats, PageHero } from '@/src/components/layout/PageHero';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Input } from '@/src/components/ui/Input';
import { Notice } from '@/src/components/ui/Notice';
import { Screen } from '@/src/components/ui/Screen';
import { ListSkeleton } from '@/src/components/ui/Skeleton';
import { ErrorState } from '@/src/components/ui/States';
import { useToast } from '@/src/components/ui/Toast';
import { Text } from '@/src/components/ui/Typography';
import { useI18n } from '@/src/i18n';
import { growthApi } from '@/src/services/api/endpoints/growth';
import { useAuthStore } from '@/src/stores/auth.store';
import { useTheme } from '@/src/theme/ThemeProvider';
import { spacing, typography } from '@/src/theme/metrics';
import { shareAnyWay, shareOnWhatsApp } from '@/src/utils/share';

/** A personal link to send to friends, and how many of them came. */
export default function InviteScreen() {
  const { t } = useI18n();
  const { colors } = useTheme();
  const { showToast } = useToast();
  const status = useAuthStore((state) => state.status);
  const invites = useQuery({ queryKey: ['invites'], queryFn: growthApi.invites, enabled: status === 'authenticated' });
  const [code, setCode] = useState('');
  const use = useMutation({
    mutationFn: () => growthApi.useCode(code),
    onSuccess: () => setCode(''),
  });
  if (status === 'anonymous') return <Redirect href={{ pathname: '/login', params: { redirect: '/invite' } }} />;

  const data = invites.data;
  const link = data?.link ?? '';
  const text = t('invite.text', { link, code: data?.code ?? '' });

  return (
    <Screen padded={false} contentStyle={styles.page}>
      <PageHero back title={t('invite.title')} subtitle={t('invite.subtitle')}>
        {data && !data.disabled ? (
          <HeroStats>
            <HeroStat value={data.total} label={t('invite.joined')} />
            <HeroStat value={data.booked} label={t('invite.booked')} />
          </HeroStats>
        ) : null}
      </PageHero>
      <View style={styles.body}>
        {invites.isError ? <ErrorState message={t('core.loadError')} onRetry={() => void invites.refetch()} /> : null}
        {invites.isLoading ? <ListSkeleton rows={2} /> : null}
        {data?.disabled ? <Notice message={t('invite.off')} /> : null}
        {data && !data.disabled ? (
          <>
            <Card>
              <Text style={[typography.small, { color: colors.textMuted }]}>{t('invite.code')}</Text>
              <Text style={[typography.display, styles.code, { color: colors.text }]} selectable>{data.code}</Text>
              <Button label={t('boards.share')} icon={<MessageCircle size={19} />} onPress={() => void shareOnWhatsApp(text)} fullWidth />
              <Button label={t('boards.shareOther')} icon={<Upload size={18} />} variant="secondary" onPress={() => void shareAnyWay(text)} fullWidth />
              <Button
                label={t('invite.copy')}
                icon={<Copy size={17} />}
                variant="ghost"
                size="sm"
                onPress={() => void Clipboard.setStringAsync(link).then(() => showToast(t('invite.copied'), 'success'))}
              />
            </Card>
            <Card variant="muted">
              <Input label={t('invite.have')} value={code} onChangeText={setCode} placeholder={t('invite.friendCode')} autoCapitalize="none" maxLength={32} />
              <Button label={t('invite.use')} size="sm" variant="secondary" disabled={!code.trim()} loading={use.isPending} onPress={() => use.mutate()} />
              {use.isSuccess ? <Notice message={t('invite.used')} tone="success" /> : null}
              {use.isError ? <Notice message={t('invite.wrong')} tone="warning" /> : null}
            </Card>
          </>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { paddingBottom: spacing.xxl },
  body: { padding: spacing.lg, gap: spacing.lg },
  code: { letterSpacing: 2 },
});
