import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { Button } from '@/src/components/ui/Button';
import { Card, SectionHeader } from '@/src/components/ui/Card';
import { Text } from '@/src/components/ui/Typography';
import { useI18n } from '@/src/i18n';
import { growthApi, type GoogleBusinessSearch } from '@/src/services/api/endpoints/growth';
import { useTheme } from '@/src/theme/ThemeProvider';
import { spacing, typography } from '@/src/theme/metrics';

const FIRST = 3;
/** With this many of our own, nobody needs more. */
export const ENOUGH_PROVIDERS = 3;

const open = (url: string) => void Linking.openURL(url).catch(() => undefined);

/**
 * Businesses from Google Maps, under a short list of our own. They never get
 * our badges, prices or booking button: they did not join. Each search counts
 * against a daily limit, so it waits until the person has stopped typing.
 * Without a list there is a button to the search in Google Maps.
 */
export function GoogleBusinesses({ search, need, place, askBii = false }: { search: GoogleBusinessSearch; need?: string; place?: string; /** Also offer to look for someone, where the screen has no button for it. */ askBii?: boolean }) {
  const { t } = useI18n();
  const { colors } = useTheme();
  const router = useRouter();
  const [all, setAll] = useState(false);
  const { serviceId, categoryId, lat, lng } = search;
  const q = search.q?.trim();
  const wanted = JSON.stringify({ q, serviceId, categoryId, lat: lat?.toFixed(2), lng: lng?.toFixed(2) });
  const [settled, setSettled] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setSettled(wanted), 900);
    return () => clearTimeout(timer);
  }, [wanted]);

  const found = useQuery({
    queryKey: ['google-businesses', wanted],
    queryFn: () => growthApi.googleBusinesses({ q, serviceId, categoryId, lat, lng }),
    enabled: settled === wanted && Boolean(serviceId || categoryId || (q?.length ?? 0) >= 2),
    // An extra: when it fails, the page is as it was.
    retry: false,
    staleTime: 5 * 60_000,
  });
  const items = found.data?.items ?? [];
  const mapsUrl = found.data?.mapsUrl;
  const about = { ...(need ? { need } : {}), ...(place ? { place } : {}) };
  if (!items.length) {
    if (!mapsUrl) return null;
    return (
      <View style={styles.section}>
        <SectionHeader title={t('google.more')} subtitle={t('google.moreBody')} />
        {askBii ? <Button label={t('someone.send')} onPress={() => router.push({ pathname: '/find-someone', params: about })} /> : null}
        <Button label={t('google.search')} variant="secondary" onPress={() => open(mapsUrl)} />
      </View>
    );
  }

  return (
    <View style={styles.section}>
      <SectionHeader title={t('google.title')} subtitle={t('google.body')} />
      {items.slice(0, all ? undefined : FIRST).map((item) => (
        <Card key={item.id} style={styles.card}>
          <View style={styles.words}>
            <Text style={[typography.bodyStrong, { color: colors.text }]}>{item.name}</Text>
            <Text style={[typography.small, { color: colors.textSecondary }]}>{item.address}</Text>
          </View>
          <Button
            label={t('google.ask')}
            accessibilityLabel={`${t('google.ask')}: ${item.name}`}
            variant="secondary"
            size="sm"
            onPress={() =>
              router.push({
                pathname: '/find-someone',
                params: { googlePlaceId: item.id, business: item.name, ...about },
              })
            }
          />
          <Button label={t('google.open')} accessibilityLabel={`${t('google.open')}: ${item.name}`} variant="ghost" size="sm" onPress={() => open(item.url)} />
        </Card>
      ))}
      {!all && items.length > FIRST ? <Button label={t('ideas.more')} variant="secondary" size="sm" onPress={() => setAll(true)} /> : null}
      {/* Google asks for this name, never translated. */}
      <Text accessibilityRole="link" onPress={() => open('https://maps.google.com/help/terms_maps')} style={[typography.small, { color: colors.textSecondary }]}>Google Maps</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.md, marginTop: spacing.lg },
  card: { gap: spacing.sm },
  words: { gap: spacing.xs },
});
