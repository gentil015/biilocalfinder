import { useStatusLabels } from '@/src/i18n/status';
import { useI18n } from '@/src/i18n';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';
import { CircleCheck, Upload } from '@/src/components/icons';
import { useEffect, useMemo, useState } from 'react';
import { RefreshControl, StyleSheet, View } from 'react-native';
import { Text } from '@/src/components/ui/Typography';
import { RoleGuardLoading } from '@/src/components/layout/RoleGuardLoading';
import { Badge } from '@/src/components/ui/Badges';
import { Button } from '@/src/components/ui/Button';
import { AppScreenHeader } from '@/src/components/ui/AppScreenHeader';
import { Card, SectionHeader } from '@/src/components/ui/Card';
import { Chip } from '@/src/components/ui/Chip';
import { Fold } from '@/src/components/ui/Fold';
import { Input } from '@/src/components/ui/Input';
import { Notice, type NoticeTone } from '@/src/components/ui/Notice';
import { Screen } from '@/src/components/ui/Screen';
import { ListSkeleton } from '@/src/components/ui/Skeleton';
import { ErrorState } from '@/src/components/ui/States';
import { queryKeys, useOfferings, useVerification } from '@/src/hooks/queries';
import { authApi } from '@/src/services/api/endpoints/auth';
import { filesApi } from '@/src/services/api/endpoints/files';
import { providerApi } from '@/src/services/api/endpoints/provider';
import { toApiError } from '@/src/services/api/errors';
import { useAuthStore } from '@/src/stores/auth.store';
import { useRoleGuard } from '@/src/hooks/useRoleGuard';
import { useTheme } from '@/src/theme/ThemeProvider';
import { spacing, typography } from '@/src/theme/metrics';
import { formatDate, humanize } from '@/src/utils/format';

const MAX_DOCUMENT_BYTES = 8 * 1024 * 1024;

const TYPES = [
  { labelKey: 'verification.type.identity', value: 'IDENTITY', doc: 'NATIONAL_ID' },
  { labelKey: 'verification.type.business', value: 'BUSINESS', doc: 'BUSINESS_REGISTRATION' },
  { labelKey: 'verification.type.service', value: 'SERVICE', doc: 'CERTIFICATE' },
] as const;

type VerificationType = (typeof TYPES)[number]['value'];



interface VerificationRecordView {
  id?: string;
  type?: string;
  status?: string;
  decisionNote?: string | null;
  offering?: { id?: string; name?: string } | null;
  legalName?: string | null;
  referenceNumber?: string | null;
  submittedAt?: string | null;
  verifiedAt?: string | null;
  expiresAt?: string | null;
  expiringSoon?: boolean;
  documents?: Array<{ originalName?: string; documentType?: string; sizeBytes?: number }>;
}

function asText(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value : null;
}

function recordTone(status?: string): 'neutral' | 'success' | 'warning' | 'danger' | 'accent' {
  if (status === 'VERIFIED') return 'success';
  if (status === 'PENDING') return 'warning';
  if (status === 'REJECTED' || status === 'SUSPENDED') return 'danger';
  if (status === 'EXPIRED') return 'accent';
  return 'neutral';
}

export default function VerificationScreen() {
  const { t, workName } = useI18n();
  const statusLabels = useStatusLabels();
  const { ready } = useRoleGuard(['PROVIDER']);
  const queryClient = useQueryClient();
  const theme = useTheme();
  const { colors } = theme;
  const verification = useVerification();
  const offerings = useOfferings();
  const [type, setType] = useState<VerificationType>('IDENTITY');
  const [serviceOfferingId, setServiceOfferingId] = useState('');
  const [legalName, setLegalName] = useState('');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [note, setNote] = useState('');
  const [document, setDocument] = useState<{ storageKey: string; name: string; sizeBytes?: number } | null>(null);
  const [notice, setNotice] = useState<{ message: string; tone: NoticeTone } | null>(null);
  const [picking, setPicking] = useState(false);
  const user = useAuthStore((state) => state.user);
  const [emailCode, setEmailCode] = useState('');
  const [emailCodeSent, setEmailCodeSent] = useState(false);
  const [emailBusy, setEmailBusy] = useState(false);
  const [emailNotice, setEmailNotice] = useState<{ message: string; tone: NoticeTone } | null>(null);

  const serviceOfferings = useMemo(
    () => (offerings.data ?? []).filter((offering) => offering.isActive !== false),
    [offerings.data],
  );
  const serviceTypeDisabled = !offerings.isPending && serviceOfferings.length === 0;

  useEffect(() => {
    if (!serviceOfferingId && serviceOfferings[0]?.id) setServiceOfferingId(serviceOfferings[0].id);
  }, [serviceOfferingId, serviceOfferings]);

  useEffect(() => {
    if (serviceTypeDisabled && type === 'SERVICE') setType('IDENTITY');
  }, [serviceTypeDisabled, type]);

  const submit = useMutation({
    mutationFn: () =>
      providerApi.submitVerification({
        type,
        ...(type === 'SERVICE' ? { serviceOfferingId } : {}),
        legalName: legalName.trim() || undefined,
        referenceNumber: referenceNumber.trim() || undefined,
        note: note.trim() || undefined,
        documents: document ? [{ storageKey: document.storageKey, documentType: TYPES.find((item) => item.value === type)!.doc }] : [],
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.verification });
      setDocument(null);
      setNotice({ message: t("ui.verification-record-submitted-for-review"), tone: 'success' });
    },
    onError: (error) => setNotice({ message: toApiError(error).message, tone: 'error' }),
  });

  const pick = async () => {
    setNotice(null);
    setPicking(true);
    try {
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
      const asset = result.assets?.[0];
      if (result.canceled || !asset) return;
      if (typeof asset.fileSize === 'number' && asset.fileSize > MAX_DOCUMENT_BYTES) {
        setNotice({ message: t("ui.file-is-too-large-max-8-mb"), tone: 'error' });
        return;
      }
      const mime = asset.mimeType?.toLowerCase() ?? '';
      if (mime && !['image/jpeg', 'image/png', 'image/webp', 'application/pdf'].includes(mime)) {
        setNotice({ message: t("ui.only-jpeg-png-webp-images"), tone: 'error' });
        return;
      }
      const name = asset.fileName?.trim() || asset.uri.split('/').pop() || 'document';
      const uploaded = await filesApi.uploadVerificationDocument({
        uri: asset.uri,
        name,
        type: asset.mimeType ?? 'image/jpeg',
      });
      setDocument({
        storageKey: uploaded.storageKey,
        name: uploaded.originalName || name,
        sizeBytes: uploaded.sizeBytes,
      });
      setNotice({ message: t("ui.document-uploaded-submit-it-for"), tone: 'success' });
    } catch (error) {
      setNotice({ message: toApiError(error).message, tone: 'error' });
    } finally {
      setPicking(false);
    }
  };

  const sendEmailCode = async () => {
    if (emailBusy) return;
    setEmailBusy(true);
    setEmailNotice(null);
    try {
      await authApi.requestContactCode('EMAIL');
      setEmailCodeSent(true);
    } catch (error) {
      setEmailNotice({ message: toApiError(error).message, tone: 'error' });
    } finally {
      setEmailBusy(false);
    }
  };

  const confirmEmailCode = async () => {
    if (emailBusy || emailCode.length !== 6) return;
    setEmailBusy(true);
    setEmailNotice(null);
    try {
      await authApi.confirmContactCode('EMAIL', emailCode);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.verification }),
        useAuthStore.getState().refreshUser(),
      ]);
      setEmailCode('');
      setEmailCodeSent(false);
      setNotice({ message: t("ui.email-address-verified"), tone: 'success' });
    } catch (error) {
      setEmailNotice({ message: toApiError(error).message, tone: 'error' });
    } finally {
      setEmailBusy(false);
    }
  };

  const data = verification.data ?? {};
  const status = asText(data.status) ?? 'UNVERIFIED';
  const records = Array.isArray(data.records) ? (data.records as VerificationRecordView[]) : [];
  const expiresAt = asText(data.expiresAt);
  const canSubmit =
    Boolean(document) &&
    !submit.isPending &&
    !picking &&
    (type !== 'SERVICE' || Boolean(serviceOfferingId));
  const statusNotice: { message: string; tone: NoticeTone } =
    status === 'VERIFIED'
      ? { message: t("ui.your-provider-verification-is-verified-clien"), tone: 'success' }
      : status === 'PENDING'
        ? { message: t("ui.your-submission-is-awaiting-review-we-will-n"), tone: 'warning' }
        : status === 'REJECTED' || status === 'SUSPENDED'
          ? { message: t("ui.check-the-review-note-on-your-record-for-det"), tone: 'error' }
          : status === 'EXPIRED'
            ? { message: t("ui.your-verification-expired-submit-a-new-docum"), tone: 'warning' }
            : { message: t("ui.submit-an-identity-document-to-begin-verific"), tone: 'info' };

  if (!ready) return <RoleGuardLoading label={t("ui.loading-verification")} />;

  const small = [typography.small, { color: colors.textSecondary }];
  const failed = status === 'REJECTED' || status === 'SUSPENDED';

  return (
    <Screen
      contentStyle={styles.page}
      refreshControl={<RefreshControl refreshing={verification.isRefetching} onRefresh={() => void verification.refetch()} tintColor={colors.primary} />}
    >
      <AppScreenHeader title={t('core.getVerified')} />
      {verification.isPending ? <ListSkeleton rows={2} /> : null}
      {verification.isError ? (
        <ErrorState message={t("ui.verification-status-could-not-be")} onRetry={() => void verification.refetch()} />
      ) : null}
      {verification.isSuccess ? <Notice message={statusNotice.message} tone={statusNotice.tone} /> : null}
      {expiresAt ? <Text style={small}>{t('core.validUntil')} {formatDate(expiresAt)}</Text> : null}

      {data.emailVerified === false ? (
        <Card>
          <Text style={[typography.h3, { color: colors.text }]}>{t("ui.verify-your-email")}</Text>
        <View style={{ gap: theme.spacing.md }}>
          <Text style={[typography.body, { color: colors.text }]}>{user?.email ?? t("ui.email-on-file")}</Text>
          <Input
            label={t('core.emailCode')}
            value={emailCode}
            onChangeText={(value) => setEmailCode(value.replace(/\D/g, '').slice(0, 6))}
            placeholder="123456"
            keyboardType="number-pad"
            autoCapitalize="none"
          />
          {emailNotice ? <Notice message={emailNotice.message} tone={emailNotice.tone} /> : null}
          <Button
            label={emailCodeSent ? t("ui.resend-code") : t("ui.send-code")}
            variant="secondary"
            onPress={() => void sendEmailCode()}
            loading={emailBusy}
            disabled={emailBusy}
            fullWidth
          />
          <Button
            label={t("ui.verify-email")}
            onPress={() => void confirmEmailCode()}
            loading={emailBusy}
            disabled={emailBusy || emailCode.length !== 6}
            fullWidth
          />
        </View>
        </Card>
      ) : null}

      <Card>
        <Text style={[typography.h3, { color: colors.text }]}>{t('core.whatSending')}</Text>
        <View style={styles.chips}>
          {TYPES.filter((option) => option.value !== 'SERVICE' || !serviceTypeDisabled).map((option) => (
            <Chip
              key={option.value}
              label={t(option.labelKey)}
              selected={type === option.value}
              onPress={() => {
                setType(option.value);
                setNotice(null);
              }}
            />
          ))}
        </View>
        <Text style={small}>
          {type === 'IDENTITY'
            ? t("ui.use-a-national-id-passport-or-driving-licenc")
            : type === 'BUSINESS'
              ? t("ui.use-your-business-registration-certificate")
              : t("ui.use-a-certificate-for-the-selected-service-o")}
        </Text>
        {type === 'SERVICE' ? (
          <View style={{ gap: spacing.sm }}>
            <Text style={[typography.bodyStrong, { color: colors.text }]}>{t('core.whichService')}</Text>
            <View style={styles.chips}>
              {serviceOfferings.map((offering) => (
                <Chip
                  key={offering.id}
                  label={workName(offering.title ?? offering.service?.name) || t("provider.services.offeringFallback")}
                  selected={offering.id === serviceOfferingId}
                  onPress={() => setServiceOfferingId(offering.id)}
                />
              ))}
            </View>
          </View>
        ) : null}
        {document ? (
          <View style={styles.row}>
            <CircleCheck size={18} color={colors.success} />
            <Text numberOfLines={1} style={[typography.body, { color: colors.text, flex: 1 }]}>{document.name}</Text>
          </View>
        ) : null}
        <Button
          label={t(document ? 'core.chooseOther' : 'core.choosePhoto')}
          variant={document ? 'ghost' : 'primary'}
          icon={<Upload size={16} color={document ? colors.primaryDark : colors.textOnPrimary} />}
          loading={picking}
          onPress={() => void pick()}
          fullWidth
        />
        <Fold title={t('core.moreDetails')}>
          <Input label={t("ui.legal-name")} value={legalName} onChangeText={setLegalName} placeholder={t("ui.name-exactly-as-on-the")} />
          <Input label={t("ui.reference-number")} value={referenceNumber} onChangeText={setReferenceNumber} />
          <Input label={t("ui.note-for-reviewer")} value={note} onChangeText={setNote} multiline numberOfLines={3} />
        </Fold>
        <Notice message={notice?.message ?? null} tone={notice?.tone ?? 'info'} />
        {document ? (
          <Button label={t('core.sendForCheck')} onPress={() => submit.mutate()} loading={submit.isPending} disabled={!canSubmit} fullWidth />
        ) : null}
      </Card>

      {records.length ? (
        <View style={{ gap: spacing.sm }}>
          <SectionHeader title={t('core.whatYouSent')} />
          {records.map((record, index) => {
            const recordStatus = asText(record.status) ?? 'PENDING';
            const kind = TYPES.find((item) => item.value === record.type);
            const reviewNote = asText(record.decisionNote);
            return (
              <Card key={asText(record.id) ?? index}>
                <View style={styles.row}>
                  <Text style={[typography.bodyStrong, { color: colors.text, flex: 1 }]}>
                    {asText(record.offering?.name) ?? (kind ? t(kind.labelKey) : humanize(asText(record.type) ?? ''))}
                  </Text>
                  <Badge label={statusLabels.verification(recordStatus)} tone={recordTone(recordStatus)} />
                </View>
                {reviewNote ? <Text style={[typography.body, { color: failed ? colors.danger : colors.text }]}>{reviewNote}</Text> : null}
                {asText(record.submittedAt) ? <Text style={small}>{formatDate(asText(record.submittedAt))}</Text> : null}
                {asText(record.expiresAt) ? <Text style={small}>{t('core.validUntil')} {formatDate(asText(record.expiresAt))}</Text> : null}
              </Card>
            );
          })}
        </View>
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { gap: spacing.lg, paddingBottom: spacing.xxxl },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
