import { useMutation, useQueryClient } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Check } from '@/src/components/icons';
import { AddServicesSheet } from '@/src/components/domain/AddServicesSheet';
import { PlacePicker, type Place } from '@/src/components/domain/PlacePicker';
import { AppScreenHeader } from '@/src/components/ui/AppScreenHeader';
import { Avatar } from '@/src/components/ui/Badges';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Chip } from '@/src/components/ui/Chip';
import { Input } from '@/src/components/ui/Input';
import { Notice } from '@/src/components/ui/Notice';
import { Screen } from '@/src/components/ui/Screen';
import { ListSkeleton } from '@/src/components/ui/Skeleton';
import { ErrorState } from '@/src/components/ui/States';
import { useToast } from '@/src/components/ui/Toast';
import { Text } from '@/src/components/ui/Typography';
import { queryKeys, useOfferings, useOnboarding } from '@/src/hooks/queries';
import { useI18n } from '@/src/i18n';
import { filesApi } from '@/src/services/api/endpoints/files';
import { providerApi } from '@/src/services/api/endpoints/provider';
import { toApiError } from '@/src/services/api/errors';
import { useTheme } from '@/src/theme/ThemeProvider';
import { radius, spacing, typography } from '@/src/theme/metrics';
import type { ProviderType } from '@/src/types/api';

const KINDS = ['INDIVIDUAL', 'TEAM', 'BUSINESS', 'AGENCY'] as const satisfies readonly ProviderType[];
type StepName = 'you' | 'services' | 'place';

/** Three steps, one open at a time: who you are, what you do, where you work. */
export default function ProviderSetupScreen() {
  const { t, workName } = useI18n();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors } = useTheme();
  const { showToast } = useToast();
  const onboarding = useOnboarding();
  const offerings = useOfferings();
  const [opened, setOpened] = useState<StepName | null>(null);
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ kind: 'INDIVIDUAL' as ProviderType, name: '', phone: '', about: '', lead: '', tin: '', size: '', photo: '' });
  const set = (change: Partial<typeof form>) => setForm((now) => ({ ...now, ...change }));
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const data = onboarding.data;
  // Only the first answer fills the form, so a later one never wipes what is being typed.
  const filled = useRef(false);
  useEffect(() => {
    if (!data || filled.current) return;
    filled.current = true;
    setForm({
      kind: data.providerType ?? 'INDIVIDUAL',
      name: data.businessName ?? '',
      phone: data.phone ?? data.accountPhone ?? '',
      about: data.bio ?? data.description ?? '',
      lead: data.representativeName ?? '',
      tin: data.registrationNumber ?? '',
      size: data.teamSize ? String(data.teamSize) : '',
      photo: data.logoUrl ?? '',
    });
  }, [data]);

  const company = form.kind === 'BUSINESS' || form.kind === 'AGENCY';
  const savedCompany = data?.providerType === 'BUSINESS' || data?.providerType === 'AGENCY';
  const mine = (offerings.data ?? []).filter((offering) => offering.isActive);
  const place = data?.location;
  const done: Record<StepName, boolean> = {
    you: Boolean(data?.providerType && data.businessName && (!savedCompany || (data.representativeName?.trim() && data.registrationNumber?.trim()))),
    services: Boolean(data?.hasActiveOffering || mine.length),
    place: Boolean(place),
  };
  const steps: StepName[] = ['you', 'services', 'place'];
  const ready = steps.every((step) => done[step]);
  const current = opened ?? steps.find((step) => !done[step]) ?? null;
  const online = data?.onboardingStep === 'COMPLETED';
  const waiting = data?.onboardingStep === 'VERIFICATION';
  const licence = data?.licences?.[0];
  const permitMissing = Boolean(licence && !licence.allowed && licence.status !== 'WAITING');

  const refresh = async () => {
    await Promise.all(
      [queryKeys.onboarding, queryKeys.providerProfile, queryKeys.offerings].map((queryKey) => queryClient.invalidateQueries({ queryKey })),
    );
  };
  const save = useMutation({
    mutationFn: async (change: () => Promise<unknown>) => {
      await change();
      await refresh();
    },
    onMutate: () => setError(null),
    onSuccess: () => setOpened(null),
    onError: (reason) => setError(toApiError(reason).message),
  });

  const saveYou = () => {
    const empty =
      form.name.trim().length < 2
        ? t('setup.name')
        : company && !form.lead.trim()
          ? t('ui.representative-name')
          : company && !form.tin.trim()
            ? t('ui.registration-number')
            : null;
    if (empty) return setError(t('setup.fill', { name: empty }));
    save.mutate(async () => {
      if (form.kind !== data?.providerType) await providerApi.setType(form.kind);
      await providerApi.updateOnboardingProfile({
        businessName: form.name.trim(),
        bio: form.about.trim() || undefined,
        phone: form.phone.trim() || undefined,
        registrationNumber: (company && form.tin.trim()) || undefined,
        representativeName: (form.kind !== 'INDIVIDUAL' && form.lead.trim()) || undefined,
        teamSize: (form.kind !== 'INDIVIDUAL' && Number(form.size)) || undefined,
        logoUrl: form.photo || undefined,
      });
    });
  };
  const savePlace = ({ label, city, latitude, longitude }: Place) =>
    save.mutate(() => providerApi.updateLocation({ label, city, latitude, longitude }));
  const finish = useMutation({
    mutationFn: () => providerApi.completeOnboarding(),
    onSuccess: async (saved) => {
      await refresh();
      // Some kinds of provider are checked first; the card at the top says so.
      if (saved.onboardingStep === 'VERIFICATION') return;
      showToast(t('setup.online'), 'success');
      router.dismissTo('/provider');
    },
    onError: (reason) => setError(toApiError(reason).message),
  });

  const choosePhoto = async () => {
    setError(null);
    setUploading(true);
    try {
      const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
      const asset = result.assets?.[0];
      if (result.canceled || !asset) return;
      const { url } = await filesApi.uploadImage({
        uri: asset.uri,
        name: asset.fileName ?? asset.uri.split('/').pop() ?? 'photo.jpg',
        type: asset.mimeType ?? 'image/jpeg',
      });
      set({ photo: url });
    } catch (reason) {
      setError(toApiError(reason).message);
    } finally {
      setUploading(false);
    }
  };

  const step = (name: StepName, title: string, summary: string | undefined, children: ReactNode) => (
    <Step
      number={steps.indexOf(name) + 1}
      title={title}
      summary={summary}
      done={done[name]}
      open={current === name}
      onOpen={() => {
        setError(null);
        setOpened(name);
      }}
    >
      {children}
      {error && current === name ? <Notice message={error} tone="error" /> : null}
    </Step>
  );

  return (
    <Screen contentStyle={{ gap: spacing.md, paddingBottom: spacing.xxl }}>
      <AppScreenHeader title={t('setup.title')} subtitle={t('setup.subtitle')} />
      {data?.review ? (
        <Card variant="elevated">
          <Text style={[typography.bodyStrong, { color: colors.text }]}>
            {t(data.review.status === 'WAITING' ? 'core.reviewWaiting' : 'core.reviewRejected')}
          </Text>
          {data.review.note ? <Text style={[typography.body, { color: colors.text }]}>{data.review.note}</Text> : null}
          <Text style={[typography.small, { color: colors.textSecondary }]}>
            {t(data.review.status === 'WAITING' ? 'core.reviewWaitingText' : 'core.reviewFix')}
          </Text>
        </Card>
      ) : null}

      {onboarding.isError ? (
        <ErrorState message={t('setup.loadError')} onRetry={() => void onboarding.refetch()} />
      ) : !data || offerings.isLoading ? (
        <ListSkeleton rows={3} />
      ) : (
        <>
          {online ? <Notice message={t('setup.online')} tone="success" /> : null}
          {online || ready ? null : (
            <Text style={[typography.small, { color: colors.textSecondary }]}>
              {t('setup.done', { count: steps.filter((name) => done[name]).length })}
            </Text>
          )}

          {step('you', t('setup.you'), data.businessName ?? undefined, (
            <>
              <Text style={[typography.bodyStrong, { color: colors.text }]}>{t('setup.kind')}</Text>
              <View style={styles.chips}>
                {KINDS.map((kind) => (
                  <Chip key={kind} onCard label={t(`setup.kind.${kind}`)} selected={form.kind === kind} onPress={() => set({ kind })} />
                ))}
              </View>
              <Input label={t('setup.name')} value={form.name} onChangeText={(name) => set({ name })} autoCapitalize="words" />
              {company ? (
                <>
                  <Input label={t('ui.representative-name')} value={form.lead} onChangeText={(lead) => set({ lead })} autoCapitalize="words" />
                  <Input label={t('ui.registration-number')} value={form.tin} onChangeText={(tin) => set({ tin })} />
                </>
              ) : null}
              {form.kind !== 'INDIVIDUAL' ? (
                <Input
                  label={t('ui.team-size')}
                  value={form.size}
                  onChangeText={(size) => set({ size: size.replace(/\D/g, '') })}
                  keyboardType="number-pad"
                />
              ) : null}
              <Input label={t('ui.phone')} value={form.phone} onChangeText={(phone) => set({ phone })} keyboardType="phone-pad" />
              <Input
                label={t('setup.about')}
                value={form.about}
                onChangeText={(about) => set({ about })}
                placeholder={t('setup.aboutExample')}
                multiline
                numberOfLines={3}
              />
              <Text style={[typography.bodyStrong, { color: colors.text }]}>{t('setup.photo')}</Text>
              <View style={styles.row}>
                <Avatar uri={form.photo || data.accountAvatarUrl} name={form.name || t('setup.you')} size={56} />
                <Button label={t('setup.choosePhoto')} variant="secondary" size="sm" loading={uploading} onPress={() => void choosePhoto()} />
              </View>
              <Button label={t('setup.next')} onPress={saveYou} loading={save.isPending} disabled={uploading} fullWidth />
            </>
          ))}

          {step('services', t('setup.services'), mine.map((offering) => workName(offering.title ?? offering.service?.name)).join(' · '), (
            <>
              <Text style={[typography.body, { color: colors.textSecondary }]}>{t('setup.servicesHint')}</Text>
              {mine.length ? (
                <Text style={[typography.bodyStrong, { color: colors.text }]}>
                  {mine.map((offering) => workName(offering.title ?? offering.service?.name)).join(' · ')}
                </Text>
              ) : null}
              <Button label={t('provider.services.emptyAction')} onPress={() => setAdding(true)} fullWidth />
              {mine.length ? (
                <Button label={t('provider.services.editOffering')} variant="secondary" onPress={() => router.push('/provider/services')} fullWidth />
              ) : null}
            </>
          ))}

          {step('place', t('setup.place'), place?.label || place?.city || undefined, <PlacePicker busy={save.isPending} onPick={savePlace} />)}

          {permitMissing && done.services ? (
            <Button label={t('core.permitTitle')} variant="secondary" onPress={() => router.push('/provider/permit')} fullWidth />
          ) : null}

          {online ? null : waiting ? (
            <Button label={t('core.waitingApproval')} disabled onPress={() => undefined} fullWidth />
          ) : ready ? (
            <View style={{ gap: spacing.sm }}>
              <Text style={[typography.body, { color: colors.textSecondary }]}>{t('setup.ready')}</Text>
              {error && !current ? <Notice message={error} tone="error" /> : null}
              <Button
                label={t('setup.finish')}
                loading={finish.isPending}
                onPress={() => (permitMissing ? router.push('/provider/permit') : finish.mutate())}
                fullWidth
              />
            </View>
          ) : null}
        </>
      )}

      {adding ? (
        <AddServicesSheet
          taken={(offerings.data ?? []).map((offering) => offering.serviceId)}
          onSaved={() => void refresh()}
          onClose={() => setAdding(false)}
          onDone={() => {
            setAdding(false);
            setOpened(null);
            void queryClient.invalidateQueries({ queryKey: queryKeys.subscriptionUsage });
          }}
        />
      ) : null}
    </Screen>
  );
}

function Step({
  number,
  title,
  summary,
  done,
  open,
  onOpen,
  children,
}: {
  number: number;
  title: string;
  summary?: string;
  done: boolean;
  open: boolean;
  onOpen: () => void;
  children: ReactNode;
}) {
  const { t } = useI18n();
  const { colors } = useTheme();
  return (
    <Card>
      <View style={styles.row}>
        <View style={[styles.number, { backgroundColor: done || open ? colors.night : colors.surfaceAlt }]}>
          {done ? <Check size={16} color={colors.white} /> : <Text style={[typography.bodyStrong, { color: open ? colors.white : colors.textMuted }]}>{number}</Text>}
        </View>
        <View style={styles.fill}>
          <Text accessibilityRole="header" style={[typography.h3, { color: open || done ? colors.text : colors.textMuted }]}>{title}</Text>
          {done && !open && summary ? (
            <Text style={[typography.small, { color: colors.textSecondary }]} numberOfLines={2}>{summary}</Text>
          ) : null}
        </View>
        {done && !open ? <Button label={t('setup.change')} accessibilityLabel={`${t('setup.change')}: ${title}`} variant="ghost" size="sm" onPress={onOpen} /> : null}
      </View>
      {open ? <View style={styles.body}>{children}</View> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  fill: { flex: 1, gap: 2 },
  body: { gap: spacing.md, paddingTop: spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  number: { width: 32, height: 32, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
});
