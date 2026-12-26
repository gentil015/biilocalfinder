import { useMutation, useQueryClient } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { CircleCheck, Upload } from '@/src/components/icons';
import { RoleGuardLoading } from '@/src/components/layout/RoleGuardLoading';
import { AppScreenHeader } from '@/src/components/ui/AppScreenHeader';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Input } from '@/src/components/ui/Input';
import { Notice } from '@/src/components/ui/Notice';
import { Screen } from '@/src/components/ui/Screen';
import { ListSkeleton } from '@/src/components/ui/Skeleton';
import { EmptyState, ErrorState } from '@/src/components/ui/States';
import { useToast } from '@/src/components/ui/Toast';
import { Text } from '@/src/components/ui/Typography';
import { queryKeys, useLicences } from '@/src/hooks/queries';
import { useRoleGuard } from '@/src/hooks/useRoleGuard';
import { useI18n, type TranslationKey } from '@/src/i18n';
import { filesApi } from '@/src/services/api/endpoints/files';
import { providerApi } from '@/src/services/api/endpoints/provider';
import { toApiError } from '@/src/services/api/errors';
import { useTheme } from '@/src/theme/ThemeProvider';
import { spacing, typography } from '@/src/theme/metrics';
import type { ProviderLicence } from '@/src/types/api';
import { dayInput, dayToIso } from '@/src/utils/day-input';
import { formatDate } from '@/src/utils/format';

const MAX_BYTES = 8 * 1024 * 1024;
const MAX_FILES = 3;

function statusText({ status, allowed }: ProviderLicence): TranslationKey {
  if (status === 'VALID') return 'core.permitValid';
  if (status === 'WAITING') return 'core.permitWaiting';
  if (status === 'SUSPENDED') return 'core.permitSuspended';
  if (status === 'EXPIRED') return 'core.permitEnded';
  return allowed ? 'core.permitKeep' : 'core.permitNeeded';
}

/** The permit for electrical work: where it stands, and sending a new one. */
export default function PermitScreen() {
  const { t } = useI18n();
  const { colors } = useTheme();
  const { ready } = useRoleGuard(['PROVIDER']);
  const licences = useLicences();

  if (!ready) return <RoleGuardLoading label={t('core.permitTitle')} />;
  return (
    <Screen contentStyle={{ gap: spacing.lg, paddingBottom: spacing.xxxl }}>
      <AppScreenHeader title={t('core.permitTitle')} />
      {licences.isPending ? <ListSkeleton rows={2} /> : null}
      {licences.isError ? <ErrorState message={t('core.loadError')} onRetry={() => void licences.refetch()} /> : null}
      {licences.data?.length === 0 ? <EmptyState title={t('core.permitTitle')} message={t('core.permitNotNeeded')} /> : null}
      {licences.data?.map((licence) => (
        <View key={licence.category} style={{ gap: spacing.lg }}>
          <Card>
            <Text style={[typography.bodyStrong, { color: colors.text }]}>{t(statusText(licence))}</Text>
            {licence.note ? <Text style={[typography.body, { color: colors.danger }]}>{licence.note}</Text> : null}
            {licence.expiresAt && licence.status !== 'EXPIRED' ? (
              <Text style={[typography.small, { color: colors.textSecondary }]}>{t('core.validUntil')} {formatDate(licence.expiresAt)}</Text>
            ) : null}
            {licence.dueAt && licence.allowed && licence.status !== 'WAITING' ? (
              <Text style={[typography.small, { color: colors.textSecondary }]}>{t('core.permitDue')} {formatDate(licence.dueAt)}</Text>
            ) : null}
          </Card>
          {licence.canSend && licence.status !== 'WAITING' ? <PermitForm licence={licence} /> : null}
        </View>
      ))}
    </Screen>
  );
}

function PermitForm({ licence }: { licence: ProviderLicence }) {
  const { t } = useI18n();
  const { colors } = useTheme();
  const { showToast } = useToast();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [number, setNumber] = useState('');
  const [endsOn, setEndsOn] = useState('');
  const [files, setFiles] = useState<{ key: string; name: string }[]>([]);
  const [picking, setPicking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const pick = async () => {
    setError(null);
    setPicking(true);
    try {
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
      const asset = result.assets?.[0];
      if (result.canceled || !asset) return;
      if (typeof asset.fileSize === 'number' && asset.fileSize > MAX_BYTES) return setError(t('ui.file-is-too-large-max-8-mb'));
      const fileName = asset.fileName?.trim() || asset.uri.split('/').pop() || 'permit.jpg';
      const saved = await filesApi.uploadVerificationDocument({ uri: asset.uri, name: fileName, type: asset.mimeType ?? 'image/jpeg' });
      setFiles((prev) => [...prev, { key: saved.storageKey, name: fileName }]);
    } catch (reason) {
      setError(toApiError(reason).message);
    } finally {
      setPicking(false);
    }
  };

  const send = useMutation({
    mutationFn: (expiresOn: string) =>
      providerApi.submitLicence({
        category: licence.category,
        legalName: name.trim(),
        referenceNumber: number.trim(),
        expiresOn,
        documents: files.map((file) => file.key),
      }),
    onSuccess: async () => {
      await Promise.all(
        [queryKeys.licences, queryKeys.onboarding, queryKeys.offerings].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
      );
      showToast(t('core.permitSent'), 'success');
      if (router.canGoBack()) router.back();
    },
    onError: (reason) => setError(toApiError(reason).message),
  });

  const submit = () => {
    const day = dayToIso(endsOn);
    if (!files.length) return setError(t('core.permitAddPhoto'));
    if (name.trim().length < 2) return setError(t('core.permitEnterName'));
    if (number.trim().length < 2) return setError(t('core.permitEnterNumber'));
    if (!day) return setError(t('core.permitEnterEnd'));
    setError(null);
    send.mutate(day);
  };

  return (
    <Card>
      <Text style={[typography.small, { color: colors.textSecondary }]}>{t('core.permitWho')}</Text>
      {files.map((file) => (
        <View key={file.key} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          <CircleCheck size={18} color={colors.success} />
          <Text numberOfLines={1} style={[typography.body, { color: colors.text, flex: 1 }]}>{file.name}</Text>
        </View>
      ))}
      {files.length < MAX_FILES ? (
        <Button
          label={t(files.length ? 'core.permitAnother' : 'core.choosePhoto')}
          variant="secondary"
          icon={<Upload size={16} color={colors.primaryDark} />}
          loading={picking}
          onPress={() => void pick()}
          fullWidth
        />
      ) : null}
      <Input label={t('core.permitName')} value={name} onChangeText={setName} maxLength={200} />
      <Input label={t('core.permitNumber')} value={number} onChangeText={setNumber} maxLength={100} />
      <Input
        label={t('core.permitEnds')}
        value={endsOn}
        onChangeText={(value) => setEndsOn(dayInput(value))}
        placeholder="31/12/2028"
        keyboardType="number-pad"
        hint={t('core.permitEndsHint')}
      />
      {error ? <Notice message={error} tone="error" /> : null}
      <Button label={t('core.permitSend')} onPress={submit} loading={send.isPending} disabled={picking} fullWidth />
    </Card>
  );
}
