import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { MapPin, Plus, Trash2 } from '@/src/components/icons';
import { PlacePicker, type Place } from '@/src/components/domain/PlacePicker';
import { AppScreenHeader } from '@/src/components/ui/AppScreenHeader';
import { Button } from '@/src/components/ui/Button';
import { Card, SectionHeader } from '@/src/components/ui/Card';
import { Chip } from '@/src/components/ui/Chip';
import { ConfirmDialog } from '@/src/components/ui/ConfirmDialog';
import { IconButton } from '@/src/components/ui/IconButton';
import { Notice } from '@/src/components/ui/Notice';
import { Screen } from '@/src/components/ui/Screen';
import { ListSkeleton } from '@/src/components/ui/Skeleton';
import { ErrorState } from '@/src/components/ui/States';
import { useToast } from '@/src/components/ui/Toast';
import { Text } from '@/src/components/ui/Typography';
import { queryKeys, useProviderProfile } from '@/src/hooks/queries';
import { useI18n } from '@/src/i18n';
import { parityProviderApi, type ServiceArea } from '@/src/services/api/endpoints/parity-provider';
import { providerApi } from '@/src/services/api/endpoints/provider';
import { toApiError } from '@/src/services/api/errors';
import { useTheme } from '@/src/theme/ThemeProvider';
import { hit, spacing, typography } from '@/src/theme/metrics';

const DISTANCES = [5, 10, 20, 50];

/** The provider's place, how far they go, and other places where they work. */
export default function WhereIWorkScreen() {
  const { t } = useI18n();
  const { colors } = useTheme();
  const { showToast } = useToast();
  const queryClient = useQueryClient();
  const profile = useProviderProfile();
  const [changing, setChanging] = useState(false);
  const [adding, setAdding] = useState(false);
  const [leaving, setLeaving] = useState<ServiceArea | null>(null);

  const place = profile.data?.location;
  const areas = profile.data?.serviceAreas ?? [];
  const distance = profile.data?.serviceRadiusKm ?? 10;
  const save = useMutation({
    mutationFn: async (change: () => Promise<unknown>) => {
      await change();
      await queryClient.invalidateQueries({ queryKey: queryKeys.providerProfile });
      void queryClient.invalidateQueries({ queryKey: queryKeys.onboarding });
    },
    onSuccess: () => {
      setChanging(false);
      setAdding(false);
      setLeaving(null);
      showToast(t('core.saved'), 'success');
    },
    onError: () => setLeaving(null),
  });
  const moveTo = ({ label, city, latitude, longitude }: Place) => save.mutate(() => providerApi.updateLocation({ label, city, latitude, longitude }));
  const addPlace = ({ label, latitude, longitude }: Place) =>
    save.mutate(() => parityProviderApi.addServiceArea({ label: label.slice(0, 120), latitude, longitude, radiusKm: distance }));

  return (
    <Screen contentStyle={{ gap: spacing.lg, paddingBottom: spacing.xxl }}>
      <AppScreenHeader title={t('core.whereIWork')} subtitle={t('place.mainHint')} />
      {save.isError ? <Notice message={toApiError(save.error).message} tone="error" /> : null}
      {profile.isError ? (
        <ErrorState message={toApiError(profile.error).message} onRetry={() => void profile.refetch()} />
      ) : profile.isPending ? (
        <ListSkeleton rows={2} />
      ) : (
        <>
          <Card>
            <SectionHeader title={t('place.main')} />
            {place ? (
              <View style={styles.row}>
                <MapPin size={20} color={colors.text} />
                <Text style={[typography.bodyStrong, styles.fill, { color: colors.text }]}>
                  {place.label || place.addressLine || place.city || t('place.main')}
                </Text>
                {changing ? null : <Button label={t('setup.change')} variant="ghost" size="sm" onPress={() => setChanging(true)} />}
              </View>
            ) : null}
            {!place || changing ? <PlacePicker busy={save.isPending} onPick={moveTo} /> : null}
          </Card>

          <Card>
            <SectionHeader title={t('place.howFar')} />
            <View style={styles.chips}>
              {[...new Set([...DISTANCES, distance])].sort((a, b) => a - b).map((km) => (
                <Chip
                  key={km}
                  onCard
                  label={`${km} km`}
                  selected={km === distance}
                  disabled={save.isPending}
                  onPress={() => km !== distance && save.mutate(() => providerApi.updateProfile({ serviceRadiusKm: km }))}
                />
              ))}
            </View>
          </Card>

          <Card>
            <SectionHeader title={t('place.others')} subtitle={areas.length ? undefined : t('place.othersHint')} />
            {areas.map((area) => (
              <View key={area.id} style={styles.row}>
                <MapPin size={20} color={colors.textMuted} />
                <View style={styles.fill}>
                  <Text style={[typography.bodyStrong, { color: colors.text }]}>{area.label}</Text>
                  <Text style={[typography.caption, { color: colors.textMuted }]}>{t('place.around', { km: area.radiusKm })}</Text>
                </View>
                <IconButton
                  icon={<Trash2 size={18} />}
                  label={t('place.remove', { name: area.label })}
                  variant="ghost"
                  tone="danger"
                  size={hit.min}
                  onPress={() => setLeaving(area)}
                />
              </View>
            ))}
            {adding ? (
              <PlacePicker busy={save.isPending} onPick={addPlace} />
            ) : (
              <Button label={t('place.addOther')} variant="secondary" icon={<Plus size={18} color={colors.text} />} onPress={() => setAdding(true)} fullWidth />
            )}
          </Card>
        </>
      )}

      <ConfirmDialog
        visible={leaving !== null}
        title={t('place.remove', { name: leaving?.label ?? '' })}
        message={t('place.removeText')}
        confirmLabel={t('provider.services.delete')}
        destructive
        loading={save.isPending}
        onConfirm={() => leaving && save.mutate(() => parityProviderApi.deleteServiceArea(leaving.id))}
        onCancel={() => setLeaving(null)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, minHeight: hit.min },
  fill: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
});
