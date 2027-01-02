import { useQueries, useQuery } from '@tanstack/react-query';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { ArrowLeft, Check, X } from '@/src/components/icons';
import { AttributeFields, missingAnswer, readAttributes, type AttributeValues } from '@/src/components/domain/AttributeFields';
import { TradePicture } from '@/src/components/domain/TradeTile';
import { BottomSheet } from '@/src/components/ui/BottomSheet';
import { Button } from '@/src/components/ui/Button';
import { IconButton } from '@/src/components/ui/IconButton';
import { Input } from '@/src/components/ui/Input';
import { Notice } from '@/src/components/ui/Notice';
import { Press } from '@/src/components/ui/Press';
import { SearchBar } from '@/src/components/ui/SearchBar';
import { ListSkeleton } from '@/src/components/ui/Skeleton';
import { ErrorState } from '@/src/components/ui/States';
import { Text } from '@/src/components/ui/Typography';
import { useSubscriptionUsage } from '@/src/hooks/queries';
import { useI18n } from '@/src/i18n';
import { discoveryApi } from '@/src/services/api/endpoints/discovery';
import { providerApi } from '@/src/services/api/endpoints/provider';
import { toApiError } from '@/src/services/api/errors';
import { useTheme } from '@/src/theme/ThemeProvider';
import { hit, radius, spacing, typography } from '@/src/theme/metrics';
import type { ServiceWithCategory } from '@/src/types/api';

/** What people offer most comes first. The website has the same order. */
const GROUPS = ['home-services', 'events', 'transport', 'technology', 'animals', 'beauty', 'lessons', 'music-film', 'business'];

/** Every trade has one general service. It lets someone start with "Plumbing" and choose exact services later. */
export const isGeneral = (service?: { slug?: string | null } | null) => service?.slug === 'general';

interface Props {
  /** Services this provider already offers. */
  taken: string[];
  /** After each service that is saved, also when a later one fails. */
  onSaved: () => void;
  onDone: (needsPermit: boolean) => void;
  onClose: () => void;
}

/** Tap your trade and that is enough. Exact services and prices are for those who want them. */
export function AddServicesSheet({ taken, onSaved, onDone, onClose }: Props) {
  const { t, workName } = useI18n();
  const { colors } = useTheme();
  const services = useQuery({ queryKey: ['services', 'to-offer'], queryFn: () => discoveryApi.services() as Promise<ServiceWithCategory[]> });
  const room = useSubscriptionUsage().data?.remainingServiceSlots ?? null;
  const [trade, setTrade] = useState<string | null>(null);
  // After the first choice the pictures fold away, so the next step is in sight.
  const [more, setMore] = useState(false);
  const [query, setQuery] = useState('');
  const [found, setFound] = useState<{ query: string; ids: string[] } | null>(null);
  // The price of each picked service. Empty: agreed with the client.
  const [prices, setPrices] = useState<Record<string, string>>({});
  const [answers, setAnswers] = useState<AttributeValues>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  // If one service fails, the ones before it are not added twice.
  const saved = useRef(new Set<string>());
  const needsPermit = useRef(false);

  const all = useMemo(() => services.data ?? [], [services.data]);
  const picked = all.filter((service) => service.id in prices);
  const exact = picked.filter((service) => !isGeneral(service));
  const generalOf = (id: string) => all.find((service) => isGeneral(service) && service.categoryId === id);
  const pickedTrades = [...new Set(exact.map((service) => service.categoryId))];
  const full = room !== null && picked.length >= room;
  const questions = useQueries({
    queries: pickedTrades.map((id) => ({ queryKey: ['category-attributes', id], queryFn: () => discoveryApi.categoryAttributes(id) })),
  }).map((result) => readAttributes(result.data));

  const trades = useMemo(() => {
    const map = new Map<string, { id: string; name: string; of: string; rank: number }>();
    for (const { categoryId, category } of all) {
      const rank = GROUPS.findIndex((group) => category?.slug?.startsWith(group));
      if (category) map.set(categoryId, { id: categoryId, name: workName(category.name), of: category.name, rank: rank < 0 ? GROUPS.length : rank });
    }
    return [...map.values()].sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name));
  }, [all, workName]);

  const needle = query.trim().toLowerCase();
  const searching = needle.length >= 2;
  useEffect(() => {
    if (needle.length < 2) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      // Knows that "umuplombiye" means Pipe repair.
      discoveryApi
        .searchServices({ q: needle, limit: 50 })
        .then((result) => (result?.items ?? []).map(({ id }) => id))
        .catch((): string[] => [])
        .then((ids) => !cancelled && setFound({ query: needle, ids }));
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [needle]);
  const waiting = searching && found?.query !== needle;
  const shown = all.filter((service) =>
    searching
      ? `${service.name} ${workName(service.name)} ${service.category?.name} ${workName(service.category?.name)}`.toLowerCase().includes(needle) || (!waiting && found!.ids.includes(service.id))
      : service.categoryId === trade && !isGeneral(service),
  );
  // The closest first: a service whose own name has the words, then in the server's order.
  if (searching && !waiting) shown.sort((a, b) => found!.ids.indexOf(a.id) - found!.ids.indexOf(b.id));
  // Someone who types "plumber" can tick the whole trade.
  if (searching) shown.sort((a, b) => Number(isGeneral(b)) - Number(isGeneral(a)));

  const toggle = (id: string) => {
    setError(null);
    setPrices(({ [id]: before, ...others }) => {
      if (before !== undefined) return others;
      // An exact service takes the place of the general one of its trade.
      const service = all.find((item) => item.id === id);
      const general = service && !isGeneral(service) ? generalOf(service.categoryId) : undefined;
      if (general && !saved.current.has(general.id)) delete others[general.id];
      return { ...others, [id]: '' };
    });
  };
  /** One tap picks the trade. With exact services already there, it opens them. */
  const tap = (id: string) => {
    const general = generalOf(id);
    if (!general || taken.includes(general.id) || saved.current.has(general.id) || exact.some((service) => service.categoryId === id)) setTrade(id);
    else {
      toggle(general.id);
      setMore(false);
    }
  };
  const folded = picked.length > 0 && !more && !trade && !searching;

  async function submit() {
    const wrong = picked.find(({ id }) => prices[id] !== '' && !(Number(prices[id]) > 0));
    const missing = missingAnswer(questions.flat(), answers);
    const problem = !picked.length
      ? t('choose.none')
      : wrong
        ? t('choose.badPrice', { name: workName(wrong.name) })
        : missing
          ? t('provider.services.requiredAttribute', { name: missing.name })
          : null;
    setError(problem);
    if (problem) return;
    setSaving(true);
    try {
      for (const service of picked) {
        if (saved.current.has(service.id)) continue;
        const own = (isGeneral(service) ? [] : questions[pickedTrades.indexOf(service.categoryId)]!).filter(({ id }) => answers[id] !== undefined && answers[id] !== '');
        const price = prices[service.id];
        const result = await providerApi.createOffering({
          serviceId: service.id,
          pricingMode: price ? 'STARTING_FROM' : 'DISCUSS',
          basePrice: price ? Number(price) : undefined,
          attributeValues: Object.fromEntries(own.map(({ id }) => [id, answers[id]])),
        });
        saved.current.add(service.id);
        needsPermit.current ||= Boolean(result.needsPermit);
      }
      onSaved();
      onDone(needsPermit.current);
    } catch (reason) {
      onSaved();
      setError(toApiError(reason).message);
      setSaving(false);
    }
  }

  const line = { borderColor: colors.border };
  return (
    <BottomSheet
      visible
      title={t('provider.services.newOffering')}
      onClose={onClose}
      footer={
        <View style={{ gap: spacing.sm }}>
          {error ? <Notice message={error} tone="error" /> : null}
          <Button label={picked.length ? t('choose.add', { count: picked.length }) : t('provider.services.createOffering')} onPress={() => void submit()} loading={saving} fullWidth />
        </View>
      }
    >
      <View style={{ gap: spacing.lg }}>
        <View style={{ gap: spacing.sm }}>
          {folded ? null : (
          <>
          <Text style={[typography.bodyStrong, { color: colors.text }]}>{t('choose.what')}</Text>
          <Text style={[typography.small, { color: colors.textSecondary }]}>{t('choose.one')}</Text>
          <SearchBar outlined value={query} onChangeText={setQuery} placeholder={t('choose.search')} />

          {services.isError ? (
            <ErrorState message={t('provider.services.loadError')} onRetry={() => void services.refetch()} />
          ) : services.isPending ? (
            <ListSkeleton rows={3} />
          ) : !searching && !trade ? (
            <View style={styles.grid}>
              {trades.map((item) => {
                const count = picked.filter((service) => service.categoryId === item.id).length;
                const general = generalOf(item.id);
                const closed = full && !count && !!general && !taken.includes(general.id);
                return (
                  <Press
                    key={item.id}
                    accessibilityRole="button"
                    accessibilityLabel={count ? `${item.name}, ${t('choose.yours', { count })}` : item.name}
                    accessibilityState={{ selected: count > 0, disabled: closed }}
                    disabled={closed}
                    onPress={() => tap(item.id)}
                    style={[styles.trade, { backgroundColor: colors.surfaceAlt, borderColor: count ? colors.night : 'transparent' }, closed && { opacity: 0.5 }]}
                  >
                    <TradePicture of={[item.of]} size={56} />
                    <Text style={[typography.caption, { color: colors.text, textAlign: 'center', fontWeight: '600' }]}>{item.name}</Text>
                    {count ? (
                      <View style={[styles.count, { backgroundColor: colors.night }]}>
                        {exact.some((service) => service.categoryId === item.id) ? (
                          <Text style={[typography.caption, { color: colors.white, fontWeight: '700' }]}>{count}</Text>
                        ) : (
                          <Check size={14} color={colors.white} />
                        )}
                      </View>
                    ) : null}
                  </Press>
                );
              })}
            </View>
          ) : (
            <View style={{ gap: spacing.sm }}>
              {!searching ? (
                <View style={styles.row}>
                  <Text style={[typography.bodyStrong, { color: colors.text, flex: 1 }]}>{trades.find(({ id }) => id === trade)?.name}</Text>
                  <Button label={t('choose.all')} variant="ghost" size="sm" icon={<ArrowLeft size={16} color={colors.text} />} onPress={() => setTrade(null)} />
                </View>
              ) : null}
              {shown.length ? <Text style={[typography.small, { color: colors.textSecondary }]}>{t('choose.tick')}</Text> : null}
              {shown.map((service) => {
                const has = taken.includes(service.id) && !(service.id in prices);
                const on = has || service.id in prices;
                // It takes the place of the general service, so there is room for it.
                const swaps = !isGeneral(service) && (generalOf(service.categoryId)?.id ?? '') in prices;
                const closed = has || saved.current.has(service.id) || (full && !on && !swaps);
                return (
                  <Press
                    key={service.id}
                    accessibilityRole="checkbox"
                    accessibilityLabel={workName(service.name)}
                    accessibilityState={{ checked: on, disabled: closed }}
                    disabled={closed}
                    onPress={() => toggle(service.id)}
                    style={[styles.choice, line, closed && { opacity: 0.5 }]}
                  >
                    <View style={[styles.box, { borderColor: on ? colors.night : colors.borderStrong, backgroundColor: on ? colors.night : 'transparent' }]}>
                      {on ? <Check size={16} color={colors.white} /> : null}
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[typography.body, { color: colors.text }]}>{workName(service.name)}</Text>
                      {searching && service.category ? <Text style={[typography.caption, { color: colors.textMuted }]}>{workName(service.category.name)}</Text> : null}
                    </View>
                    {has ? <Text style={[typography.caption, { color: colors.textMuted }]}>{t('choose.has')}</Text> : null}
                  </Press>
                );
              })}
              {searching && !shown.length ? (
                <Text style={[typography.small, { color: colors.textSecondary }]}>{t(waiting ? 'common.searching' : 'provider.services.emptySearch')}</Text>
              ) : null}
            </View>
          )}
          </>
          )}
          {full ? <Notice message={room === 0 ? t('choose.noRoom') : t('choose.room', { count: room! })} tone="info" /> : null}
        </View>

        {picked.length ? (
          <View style={{ gap: spacing.md }}>
            <View style={{ gap: 2 }}>
              <Text style={[typography.bodyStrong, { color: colors.text }]}>{t('choose.yours', { count: picked.length })}</Text>
              {exact.length ? <Text style={[typography.small, { color: colors.textSecondary }]}>{t('choose.priceHint')}</Text> : null}
            </View>
            {picked.filter(isGeneral).map((service) => {
              const name = workName(service.category?.name ?? service.name);
              return (
                <View key={service.id} style={[styles.general, line]}>
                  <View style={styles.row}>
                    <Text style={[typography.bodyStrong, { color: colors.text, flex: 1 }]}>{name}</Text>
                    {saved.current.has(service.id) ? null : (
                      <IconButton icon={<X size={18} />} label={t('choose.remove', { name })} variant="ghost" size={hit.min} onPress={() => toggle(service.id)} />
                    )}
                  </View>
                  <Text style={[typography.small, { color: colors.textSecondary }]}>{t('choose.enough')}</Text>
                  {saved.current.has(service.id) ? null : (
                    <Button
                      label={t('choose.exactNow')}
                      accessibilityLabel={`${t('choose.exactNow')}: ${name}`}
                      variant="ghost"
                      size="sm"
                      onPress={() => {
                        setQuery('');
                        setTrade(service.categoryId);
                      }}
                    />
                  )}
                </View>
              );
            })}
            {exact.map((service) => (
              <View key={service.id} style={styles.price}>
                <Input
                  label={t('choose.price', { name: workName(service.name) })}
                  value={prices[service.id]!}
                  onChangeText={(text) => setPrices((now) => ({ ...now, [service.id]: text.replace(/[^0-9]/g, '') }))}
                  keyboardType="number-pad"
                  placeholder={t('choose.agree')}
                  editable={!saved.current.has(service.id)}
                  containerStyle={{ flex: 1 }}
                />
                {saved.current.has(service.id) ? null : (
                  <IconButton icon={<X size={18} />} label={t('choose.remove', { name: workName(service.name) })} variant="ghost" size={hit.min} onPress={() => toggle(service.id)} />
                )}
              </View>
            ))}
            {folded && !full ? <Button label={t('choose.more')} variant="secondary" onPress={() => setMore(true)} /> : null}
            {pickedTrades.map((id, index) => (
              <AttributeFields
                key={id}
                attributes={questions[index]!.filter(({ isRequired }) => isRequired)}
                values={answers}
                onChange={(question, value) => setAnswers((now) => ({ ...now, [question]: value }))}
              />
            ))}
          </View>
        ) : null}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  trade: { width: '31%', flexGrow: 1, alignItems: 'center', gap: spacing.xs, borderRadius: radius.lg, paddingHorizontal: 4, paddingVertical: spacing.sm, borderWidth: 2 },
  count: { position: 'absolute', top: 6, right: 6, minWidth: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  choice: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: hit.min, borderWidth: 1, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  box: { width: 24, height: 24, borderRadius: 7, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  general: { gap: spacing.xs, borderWidth: 1, borderRadius: radius.md, padding: spacing.md },
  price: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.xs },
});
