import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, StyleSheet, View } from 'react-native';
import { RoleGuardLoading } from '@/src/components/layout/RoleGuardLoading';
import { AppScreenHeader } from '@/src/components/ui/AppScreenHeader';
import { Badge } from '@/src/components/ui/Badges';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Input } from '@/src/components/ui/Input';
import { Notice } from '@/src/components/ui/Notice';
import { Screen } from '@/src/components/ui/Screen';
import { ListSkeleton } from '@/src/components/ui/Skeleton';
import { ErrorState } from '@/src/components/ui/States';
import { Text } from '@/src/components/ui/Typography';
import { useRoleGuard } from '@/src/hooks/useRoleGuard';
import { useI18n } from '@/src/i18n';
import { parityCustomerApi } from '@/src/services/api/endpoints/parity-customer';
import { toApiError } from '@/src/services/api/errors';
import { useTheme } from '@/src/theme/ThemeProvider';
import { radius, spacing, typography } from '@/src/theme/metrics';
import { problemLabel, problemStatus } from '@/src/utils/dispute';

type Photo = { uri: string; name: string; type: string };

export default function ProblemScreen() {
  const { t, date } = useI18n();
  const { ready } = useRoleGuard(['CLIENT', 'PROVIDER']);
  const { id } = useLocalSearchParams<{ id: string }>();
  const queryClient = useQueryClient();
  const { colors } = useTheme();
  const [message, setMessage] = useState('');
  const [photo, setPhoto] = useState<Photo | null>(null);
  const [caption, setCaption] = useState('');
  const problem = useQuery({ queryKey: ['dispute', id], queryFn: () => parityCustomerApi.getDispute(id), enabled: Boolean(id) });
  const refresh = () =>
    Promise.all([['dispute', id], ['disputes', 'mine']].map((queryKey) => queryClient.invalidateQueries({ queryKey })));

  const send = useMutation({
    mutationFn: () => parityCustomerApi.addDisputeMessage(id, message.trim()),
    onSuccess: () => {
      setMessage('');
      return refresh();
    },
  });
  const upload = useMutation({
    mutationFn: (file: Photo) => parityCustomerApi.addDisputeEvidence(id, file, caption.trim() || undefined),
    onSuccess: () => {
      setPhoto(null);
      setCaption('');
      return refresh();
    },
  });
  const pick = async () => {
    const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
    const asset = picked.assets?.[0];
    if (picked.canceled || !asset) return;
    setPhoto({ uri: asset.uri, name: asset.fileName ?? `photo-${Date.now()}.jpg`, type: asset.mimeType ?? 'image/jpeg' });
  };

  if (!ready) return <RoleGuardLoading />;
  const data = problem.data;
  if (!data) {
    return (
      <Screen contentStyle={styles.page}>
        <AppScreenHeader title={t('core.problemTitle')} />
        {problem.isError || !id ? (
          <ErrorState message={t('core.loadError')} onRetry={() => void problem.refetch()} />
        ) : (
          <ListSkeleton rows={3} />
        )}
      </Screen>
    );
  }

  const status = problemStatus(data.status);
  const failure = send.error ?? upload.error;
  const small = [typography.small, { color: colors.textSecondary }];

  return (
    <Screen
      contentStyle={styles.page}
      refreshControl={<RefreshControl refreshing={problem.isRefetching} onRefresh={() => void problem.refetch()} tintColor={colors.primary} />}
    >
      <AppScreenHeader title={t(problemLabel(data.category))} />
      <View style={styles.row}>
        <Badge label={t(status.label)} tone={status.tone} />
        <Text style={small}>{date(data.createdAt, { dateStyle: 'medium' })}</Text>
      </View>
      {data.resolution ? (
        <Card variant="muted">
          <Text style={[typography.bodyStrong, { color: colors.text }]}>{t('core.ourDecision')}</Text>
          <Text style={[typography.body, { color: colors.text }]}>{data.resolution}</Text>
        </Card>
      ) : null}
      <Card>
        <Text style={[typography.body, { color: colors.text }]}>{data.details || data.reason}</Text>
        {data.evidence.length ? (
          <View style={styles.photos}>
            {data.evidence.map((item) => (
              <View key={item.id} style={styles.photo}>
                {item.url ? <Image source={{ uri: item.url }} style={styles.image} contentFit="cover" /> : null}
                {item.description ? <Text style={small} numberOfLines={2}>{item.description}</Text> : null}
              </View>
            ))}
          </View>
        ) : null}
      </Card>

      {data.messages.map((item) => (
        <Card key={item.id} variant="muted">
          <Text style={[typography.bodyStrong, { color: colors.text }]}>
            {[item.author?.firstName, item.author?.lastName].filter(Boolean).join(' ') || 'BII LocalFinder'}
          </Text>
          <Text style={[typography.body, { color: colors.text }]}>{item.body}</Text>
          <Text style={small}>{date(item.createdAt, { dateStyle: 'medium', timeStyle: 'short' })}</Text>
        </Card>
      ))}

      {failure ? <Notice message={toApiError(failure).message} tone="error" /> : null}
      {status.open ? (
        <Card>
          <Input label={t('core.message')} hint={t('core.whoCanRead')} value={message} onChangeText={setMessage} multiline numberOfLines={3} />
          <Button
            label={t('messaging.send')}
            disabled={!message.trim()}
            loading={send.isPending}
            onPress={() => send.mutate()}
            fullWidth
          />
          {photo ? (
            <>
              <Image source={{ uri: photo.uri }} style={styles.image} contentFit="cover" />
              <Input label={t('ui.description-optional')} value={caption} onChangeText={setCaption} />
              <Button label={t('core.sendPhoto')} loading={upload.isPending} onPress={() => upload.mutate(photo)} fullWidth />
            </>
          ) : null}
          <Button
            label={t(photo ? 'core.chooseOther' : 'core.addPhotos')}
            variant="secondary"
            disabled={upload.isPending}
            onPress={() => void pick()}
            fullWidth
          />
        </Card>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { gap: spacing.md, paddingBottom: spacing.xxxl },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  photos: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  photo: { width: 110, gap: spacing.xs },
  image: { width: 110, height: 110, borderRadius: radius.md },
});
