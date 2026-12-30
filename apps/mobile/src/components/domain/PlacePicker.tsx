import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { LocateFixed, MapPin } from '@/src/components/icons';
import { Button } from '@/src/components/ui/Button';
import { Notice } from '@/src/components/ui/Notice';
import { Press } from '@/src/components/ui/Press';
import { SearchBar } from '@/src/components/ui/SearchBar';
import { Skeleton } from '@/src/components/ui/Skeleton';
import { Text } from '@/src/components/ui/Typography';
import { useCurrentLocation } from '@/src/hooks/useLocation';
import { useI18n } from '@/src/i18n';
import { discoveryApi } from '@/src/services/api/endpoints/discovery';
import { toApiError } from '@/src/services/api/errors';
import { useTheme } from '@/src/theme/ThemeProvider';
import { hit, radius, spacing, typography } from '@/src/theme/metrics';

export interface Place {
  label: string;
  city?: string;
  latitude: number;
  longitude: number;
}

/** A place by its name or by the phone. Nobody has to know its numbers. */
export function PlacePicker({ onPick, busy = false }: { onPick: (place: Place) => void; busy?: boolean }) {
  const { t } = useI18n();
  const { colors } = useTheme();
  const here = useCurrentLocation();
  const [query, setQuery] = useState('');
  const [asked, setAsked] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setAsked(query.trim()), 350);
    return () => clearTimeout(timer);
  }, [query]);
  const places = useQuery({ queryKey: ['places', asked], queryFn: () => discoveryApi.geocode(asked), enabled: asked.length >= 3 });
  const typed = query.trim().length >= 3;

  const useHere = async () => {
    const found = await here.refresh();
    if (!found) return;
    // Without an address the label is only numbers.
    const numbers = /^-?\d+\.\d+, -?\d+\.\d+$/.test(found.label);
    onPick({ ...found, label: numbers ? (found.city ?? t('place.main')) : found.label });
  };

  return (
    <View style={{ gap: spacing.sm }}>
      <SearchBar outlined value={query} onChangeText={setQuery} placeholder={t('place.search')} />
      {typed && (places.isFetching || asked !== query.trim()) ? (
        <Skeleton height={hit.min} />
      ) : typed && places.isError ? (
        <Notice message={toApiError(places.error).message} tone="error" />
      ) : typed ? (
        places.data?.length ? (
          places.data.slice(0, 6).map((place, index) => (
            <Press
              key={`${place.label}-${index}`}
              accessibilityRole="button"
              accessibilityLabel={place.label}
              disabled={busy}
              onPress={() => onPick({ label: place.label, city: place.city ?? undefined, latitude: place.latitude, longitude: place.longitude })}
              style={[styles.place, { borderColor: colors.border, backgroundColor: colors.background }]}
            >
              <MapPin size={18} color={colors.textMuted} />
              <Text style={[typography.body, { color: colors.text, flex: 1 }]}>{place.label}</Text>
            </Press>
          ))
        ) : (
          <Text style={[typography.small, { color: colors.textSecondary }]}>{t('place.none')}</Text>
        )
      ) : null}
      <Button
        label={t('place.here')}
        variant="secondary"
        icon={<LocateFixed size={18} color={colors.text} />}
        loading={here.loading || busy}
        onPress={() => void useHere()}
        fullWidth
      />
      {here.error ? <Notice message={t('place.noPhone')} tone="info" /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  place: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: hit.min,
    borderWidth: 1,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
});
