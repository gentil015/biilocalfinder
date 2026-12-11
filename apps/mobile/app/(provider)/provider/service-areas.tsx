import { useI18n } from '@/src/i18n';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { BriefcaseBusiness, GraduationCap, Images, MapPin, Trash2, TrendingUp } from '@/src/components/icons';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { RefreshControl, StyleSheet, View } from 'react-native';
import { Text } from '@/src/components/ui/Typography';
import { AppScreenHeader } from '@/src/components/ui/AppScreenHeader';
import { Badge } from '@/src/components/ui/Badges';
import { Button } from '@/src/components/ui/Button';
import { Card, SectionHeader } from '@/src/components/ui/Card';
import { ConfirmDialog } from '@/src/components/ui/ConfirmDialog';
import { IconButton } from '@/src/components/ui/IconButton';
import { Input } from '@/src/components/ui/Input';
import { MenuRow } from '@/src/components/ui/MenuRow';
import { Notice, type NoticeTone } from '@/src/components/ui/Notice';
import { Screen } from '@/src/components/ui/Screen';
import { Skeleton } from '@/src/components/ui/Skeleton';
import { EmptyState, ErrorState } from '@/src/components/ui/States';
import { useToast } from '@/src/components/ui/Toast';
import { queryKeys, useProviderProfile } from '@/src/hooks/queries';
import {
  parityProviderApi,
  type AddServiceAreaDto,
  type ServiceArea,
} from '@/src/services/api/endpoints/parity-provider';
import { toApiError } from '@/src/services/api/errors';
import { useTheme } from '@/src/theme/ThemeProvider';
import { spacing, typography } from '@/src/theme/metrics';

interface AreaErrors {
  label?: string;
  latitude?: string;
  longitude?: string;
  radiusKm?: string;
}

export default function ProviderServiceAreasScreen() {
  const { t } = useI18n();
  const router = useRouter();
  const queryClient = useQueryClient();
  const theme = useTheme();
  const { colors } = theme;
  const { showToast } = useToast();
  const profile = useProviderProfile();
  const [label, setLabel] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [radiusKm, setRadiusKm] = useState('10');
  const [errors, setErrors] = useState<AreaErrors>({});
  const [notice, setNotice] = useState<{ message: string; tone: NoticeTone } | null>(null);
  const [pendingRemove, setPendingRemove] = useState<ServiceArea | null>(null);

  const location = profile.data?.location;
  useEffect(() => {
    if (!location) return;
    setLatitude((current) => (current === '' ? String(location.latitude) : current));
    setLongitude((current) => (current === '' ? String(location.longitude) : current));
  }, [location?.latitude, location?.longitude]);

  const invalidate = async () => queryClient.invalidateQueries({ queryKey: queryKeys.providerProfile });

  const add = useMutation({
    mutationFn: (dto: AddServiceAreaDto) => parityProviderApi.addServiceArea(dto),
    onSuccess: async () => {
      await invalidate();
      setLabel('');
      setNotice(null);
      showToast(t("ui.coverage-area-added"), 'success');
    },
    onError: (error) => setNotice({ message: toApiError(error).message, tone: 'error' }),
  });

  const remove = useMutation({
    mutationFn: (id: string) => parityProviderApi.deleteServiceArea(id),
    onSuccess: async () => {
      await invalidate();
      setNotice(null);
      showToast(t("ui.coverage-area-removed"), 'success');
    },
    onError: (error) => setNotice({ message: toApiError(error).message, tone: 'error' }),
  });

  const areas = profile.data?.serviceAreas ?? [];

  const submit = () => {
    const name = label.trim();
    const lat = Number(latitude);
    const lng = Number(longitude);
    const radius = Number(radiusKm);
    const nextErrors: AreaErrors = {};
    if (name.length === 0) nextErrors.label = t('provider.error.areaName');
    if (latitude.trim() === '' || !Number.isFinite(lat) || lat < -90 || lat > 90) {
      nextErrors.latitude = t('provider.error.latitude');
    }
    if (longitude.trim() === '' || !Number.isFinite(lng) || lng < -180 || lng > 180) {
      nextErrors.longitude = t('provider.error.longitude');
    }
    if (!Number.isFinite(radius) || radius < 1) nextErrors.radiusKm = t('provider.error.radius');
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      setNotice({ message: t("ui.check-the-highlighted-fields-before-3"), tone: 'warning' });
      return;
    }
    setNotice(null);
    add.mutate({ label: name, latitude: lat, longitude: lng, radiusKm: radius });
  };

  const confirmRemove = () => {
    if (!pendingRemove) return;
    const id = pendingRemove.id;
    setPendingRemove(null);
    remove.mutate(id);
  };

  return (
    <Screen
      contentStyle={{ gap: theme.spacing.lg, paddingBottom: theme.spacing.xxl }}
      refreshControl={
        <RefreshControl refreshing={profile.isFetching} onRefresh={() => void profile.refetch()} />
      }
    >
      <AppScreenHeader
        eyebrow={t("ui.provider-tools")}
        title={t("ui.service-areas")}
        subtitle={t("ui.where-you-can-serve-clients")}
      />

      <Notice message={notice?.message ?? null} tone={notice?.tone ?? 'error'} />

      <Card variant="elevated">
        <View style={styles.formGroup}>
          <Text style={[typography.eyebrow, { color: colors.primary }]}>{t("ui.area-details")}</Text>
          <Input
            label={t("ui.area-name")}
            value={label}
            onChangeText={setLabel}
            placeholder={t("ui.e-g-kigali-city")}
            error={errors.label}
          />
        </View>
        <View style={styles.formGroup}>
          <Text style={[typography.eyebrow, { color: colors.primary }]}>{t("ui.centre-point")}</Text>
          <Input
            label={t("ui.latitude")}
            value={latitude}
            onChangeText={setLatitude}
            keyboardType="numeric"
            placeholder="-1.9441"
            hint={t("ui.pre-filled-from-your-saved")}
            error={errors.latitude}
          />
          <Input
            label={t("ui.longitude")}
            value={longitude}
            onChangeText={setLongitude}
            keyboardType="numeric"
            placeholder="30.0619"
            error={errors.longitude}
          />
        </View>
        <View style={styles.formGroup}>
          <Text style={[typography.eyebrow, { color: colors.primary }]}>{t('eyebrow.coverage')}</Text>
          <Input
            label={t("ui.radius-in-km")}
            value={radiusKm}
            onChangeText={setRadiusKm}
            keyboardType="numeric"
            hint={t("ui.minimum-1-km")}
            error={errors.radiusKm}
          />
        </View>
        <Button label={t("ui.add-area")} onPress={submit} loading={add.isPending} fullWidth />
      </Card>

      <View style={{ gap: theme.spacing.sm }}>
        <SectionHeader title={t("ui.your-areas")} subtitle={`${areas.length} saved`} />
        {profile.isPending ? (
          <View style={{ gap: theme.spacing.sm }}>
            <Card variant="muted">
              <Skeleton height={18} />
              <Skeleton width="55%" height={12} />
            </Card>
            <Card variant="muted">
              <Skeleton height={18} />
              <Skeleton width="65%" height={12} />
            </Card>
          </View>
        ) : null}
        {profile.isError ? (
          <ErrorState message={t("ui.your-service-areas-could-not")} onRetry={() => void profile.refetch()} />
        ) : null}
        {profile.isSuccess && areas.length === 0 ? (
          <EmptyState
            icon={<MapPin size={24} color={colors.primaryDark} />}
            title={t("ui.no-coverage-areas-yet")}
            message={t("ui.add-an-area-so-nearby")}
          />
        ) : null}
        {areas.map((area) => (
          <Card key={area.id} variant="default">
            <View style={styles.row}>
              <MapPin size={18} color={colors.primaryDark} />
              <View style={{ flex: 1, gap: theme.spacing.xs }}>
                <Text style={[typography.bodyStrong, { color: colors.text }]}>{area.label}</Text>
                <Text style={[typography.caption, { color: colors.textMuted }]}>
                  {area.latitude.toFixed(4)}, {area.longitude.toFixed(4)}
                </Text>
              </View>
              <Badge label={`${area.radiusKm} km`} tone="success" />
              <IconButton
                icon={<Trash2 size={18} />}
                label={`Remove ${area.label}`}
                variant="ghost"
                tone="danger"
                size={theme.hit.compact}
                disabled={remove.isPending}
                onPress={() => setPendingRemove(area)}
              />
            </View>
          </Card>
        ))}
      </View>

      <Card variant="muted">
        <SectionHeader title={t("ui.more-provider-tools")} />
        <MenuRow
          icon={<Images size={18} color={colors.primaryDark} />}
          label={t("ui.portfolio")}
          onPress={() => router.push('/provider/portfolio')}
        />
        <MenuRow
          icon={<BriefcaseBusiness size={18} color={colors.primaryDark} />}
          label={t("ui.experience")}
          onPress={() => router.push('/provider/experience')}
        />
        <MenuRow
          icon={<GraduationCap size={18} color={colors.primaryDark} />}
          label={t("ui.education")}
          onPress={() => router.push('/provider/education')}
        />
        <MenuRow
          icon={<TrendingUp size={18} color={colors.primaryDark} />}
          label={t("ui.insights")}
          onPress={() => router.push('/provider/insights')}
        />
      </Card>

      <ConfirmDialog
        visible={Boolean(pendingRemove)}
        title={t("ui.remove-service-area")}
        message={`Clients will no longer see ${pendingRemove?.label ?? 'this area'} as part of your coverage.`}
        confirmLabel={t("ui.remove-area")}
        destructive
        loading={remove.isPending}
        onConfirm={confirmRemove}
        onCancel={() => setPendingRemove(null)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  formGroup: { gap: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
});
