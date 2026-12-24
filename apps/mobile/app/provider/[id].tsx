import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Linking, ScrollView, StyleSheet, View } from 'react-native';
import { ArrowLeft, Heart, Star } from '@/src/components/icons';
import { ProviderPortfolioGallery } from '@/src/components/domain/ProviderPortfolioGallery';
import { useMoneyLabel, usePricingLabel } from '@/src/components/domain/Pricing';
import { ReviewCard } from '@/src/components/domain/ReviewCard';
import { Avatar, VerificationBadge } from '@/src/components/ui/Badges';
import { Button } from '@/src/components/ui/Button';
import { Card, SectionHeader } from '@/src/components/ui/Card';
import { Fold } from '@/src/components/ui/Fold';
import { IconButton } from '@/src/components/ui/IconButton';
import { Notice } from '@/src/components/ui/Notice';
import { Screen } from '@/src/components/ui/Screen';
import { ProfileSkeleton } from '@/src/components/ui/Skeleton';
import { ErrorState } from '@/src/components/ui/States';
import { Text } from '@/src/components/ui/Typography';
import { queryKeys, useFavorites, useProvider, useProviderReviews, useReviewSummary } from '@/src/hooks/queries';
import { useI18n } from '@/src/i18n';
import { discoveryApi } from '@/src/services/api/endpoints/discovery';
import { messagingApi } from '@/src/services/api/endpoints/messaging';
import { toApiError } from '@/src/services/api/errors';
import { useAuthStore } from '@/src/stores/auth.store';
import { useTheme } from '@/src/theme/ThemeProvider';
import { borderWidth, spacing, typography } from '@/src/theme/metrics';
import type { OfferingItem } from '@/src/types/api';
import { formatAddress, formatBusinessName, formatServiceTitle } from '@/src/utils/format';

const FIRST_REVIEWS = 3;
const FIRST_SERVICES = 6;

/**
 * A provider's page in the order a client decides: who is this and are they
 * trusted, what do they do and cost, what does it look like, what do others
 * say. The rest is folded away.
 */
export default function ProviderScreen() {
  const { id, startConversation } = useLocalSearchParams<{ id: string; startConversation?: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors } = useTheme();
  const { t, date } = useI18n();
  const money = useMoneyLabel();
  const priceOf = usePricingLabel();
  const authStatus = useAuthStore((state) => state.status);
  const role = useAuthStore((state) => state.user?.role);
  const provider = useProvider(id);
  const reviews = useProviderReviews(id);
  const summary = useReviewSummary(id);
  const favorites = useFavorites();
  const [allServices, setAllServices] = useState(false);
  const [allReviews, setAllReviews] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const saved = Boolean(favorites.data?.some((item) => item.id === id));
  const toggleSaved = useMutation({
    mutationFn: async () => {
      if (saved) await discoveryApi.removeFavorite(id);
      else await discoveryApi.addFavorite(id);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.favorites }),
    onError: (error) => setNotice(toApiError(error).message),
  });
  const contact = useMutation({
    mutationFn: () => discoveryApi.providerContact(id),
    onError: () => setNotice(t('core.contactNote')),
  });
  const chat = useMutation({
    mutationFn: () => messagingApi.createConversation(id),
    onSuccess: (conversation) => router.push({ pathname: '/messages/[id]', params: { id: conversation.id } }),
    onError: (error) => setNotice(toApiError(error).message),
  });

  // Back from signing in to message this provider: open the chat, once.
  const continued = useRef(false);
  const openChat = chat.mutate;
  useEffect(() => {
    if (startConversation !== '1' || authStatus !== 'authenticated' || role !== 'CLIENT' || continued.current) return;
    continued.current = true;
    openChat();
  }, [authStatus, openChat, role, startConversation]);

  const message = () => {
    if (authStatus === 'loading') return;
    if (authStatus !== 'authenticated') {
      router.push({ pathname: '/login', params: { messageProviderId: id } });
    } else if (role !== 'CLIENT') {
      setNotice(t('messaging.providerCannotStart'));
    } else {
      setNotice(null);
      chat.mutate();
    }
  };

  const back = <IconButton icon={<ArrowLeft size={20} color={colors.text} />} label={t('core.back')} variant="ghost" onPress={() => router.back()} />;
  if (provider.isLoading) return <Screen>{back}<ProfileSkeleton /></Screen>;
  if (provider.isError || !provider.data) {
    return (
      <Screen>
        {back}
        <ErrorState message={t('ui.this-provider-profile-could-not')} onRetry={() => void provider.refetch()} />
      </Screen>
    );
  }

  const data = provider.data;
  const name = formatBusinessName(data.businessName);
  const offerings = data.serviceOfferings ?? [];
  const cheapest = offerings
    .filter((offering) => offering.basePrice != null)
    .sort((a, b) => Number(a.basePrice) - Number(b.basePrice))[0];
  const reviewCount = summary.data?.total ?? data.reviewCount ?? 0;
  const rating = Number(data.rating ?? 0);
  const city = formatAddress(data.location?.city ?? data.location?.label ?? data.city);
  const availability = data.availability;
  const available =
    !availability || availability.paused || !availability.nextAvailableDate
      ? null
      : availability.availableToday
        ? t('core.availableToday')
        : availability.availableTomorrow
          ? t('core.availableTomorrow')
          : `${t('core.nextAvailable')}: ${date(availability.nextAvailableDate, { day: 'numeric', month: 'short' })}`;
  const photos = (data.portfolios ?? []).filter((project) => project.images?.length);
  const about = [data.description, data.bio].filter((text, index, all): text is string => Boolean(text) && all.indexOf(text) === index);
  const month = (value?: string | null) =>
    value ? date(value, { month: 'short', year: 'numeric', timeZone: 'UTC' }) : '';
  const period = (item: { startDate?: string | null; endDate?: string | null; isCurrent?: boolean | null }) =>
    [month(item.startDate), item.isCurrent ? t('core.now') : month(item.endDate)].filter(Boolean).join(' – ');

  const ask = (offering?: OfferingItem) =>
    router.push({
      pathname: '/request/new',
      params: { providerId: id, ...(offering ? { serviceOfferingId: offering.id, serviceId: offering.serviceId } : {}) },
    });
  const small = [typography.small, { color: colors.textSecondary }];

  return (
    <Screen scroll={false} padded={false} edges={['top', 'bottom']} contentStyle={styles.fill}>
      <ScrollView contentContainerStyle={styles.page}>
        <View style={styles.row}>
          {back}
          <View style={styles.fill} />
          <IconButton
            icon={<Heart size={20} color={saved ? colors.danger : colors.text} fill={saved ? colors.danger : 'transparent'} />}
            label={saved ? t('ui.remove-favorite') : t('core.save')}
            variant="ghost"
            disabled={toggleSaved.isPending}
            onPress={() => toggleSaved.mutate()}
          />
        </View>

        <View style={[styles.row, styles.top]}>
          <Avatar uri={data.logoUrl ?? data.avatarUrl} name={name} size={76} />
          <View style={[styles.fill, styles.tight]}>
            <Text accessibilityRole="header" style={[typography.h1, { color: colors.text }]}>{name}</Text>
            <VerificationBadge status={data.verificationStatus} adminVerified={data.adminVerified} />
            <View style={styles.row}>
              <Star size={16} color={colors.gold} fill={colors.gold} />
              <Text style={[typography.bodyStrong, { color: colors.text }]}>
                {reviewCount > 0 && rating > 0 ? `${rating.toFixed(1)} (${reviewCount})` : t('core.new')}
              </Text>
            </View>
            {city || available ? <Text style={small}>{[city, available].filter(Boolean).join(' · ')}</Text> : null}
            {data.yearsOfExperience > 0 ? <Text style={small}>{t('core.experienceYears')}: {data.yearsOfExperience}</Text> : null}
            {data.completedJobCount ? <Text style={small}>{t('core.jobsDone')}: {data.completedJobCount}</Text> : null}
          </View>
        </View>

        {notice ? <Notice message={notice} tone="info" /> : null}

        <View>
          <SectionHeader title={t('core.services')} />
          {offerings.length === 0 ? (
            <Text style={small}>{t('core.noServices')}</Text>
          ) : (
            <Card style={styles.list}>
              {(allServices ? offerings : offerings.slice(0, FIRST_SERVICES)).map((offering, index) => (
                <View key={offering.id} style={[styles.service, index > 0 && { borderTopWidth: borderWidth.thin, borderTopColor: colors.border }]}>
                  <Text style={[typography.bodyStrong, { color: colors.text }]}>{formatServiceTitle(offering.title ?? offering.service?.name)}</Text>
                  <Text style={[typography.bodyStrong, { color: colors.primaryDark }]}>{priceOf(offering)}</Text>
                  {offering.description ? <Text style={small} numberOfLines={3}>{offering.description}</Text> : null}
                  <Button label={t('core.askPrice')} variant="secondary" size="sm" onPress={() => ask(offering)} />
                </View>
              ))}
            </Card>
          )}
          {!allServices && offerings.length > FIRST_SERVICES ? (
            <Button label={`${t('core.showAll')} (${offerings.length})`} variant="ghost" onPress={() => setAllServices(true)} />
          ) : null}
        </View>

        {photos.length > 0 ? (
          <View>
            <SectionHeader title={t('core.photos')} />
            <ProviderPortfolioGallery projects={photos} />
          </View>
        ) : null}

        {about.length > 0 ? (
          <View style={styles.tight}>
            <SectionHeader title={t('core.about')} />
            {about.map((text) => <Text key={text} style={[typography.body, { color: colors.textSecondary }]}>{text}</Text>)}
          </View>
        ) : null}

        <View>
          <SectionHeader title={t('core.reviews')} />
          {reviews.isError ? (
            <ErrorState message={t('ui.reviews-could-not-be-loaded')} onRetry={() => void reviews.refetch()} />
          ) : reviews.data?.items.length ? (
            <View style={styles.stack}>
              {(allReviews ? reviews.data.items : reviews.data.items.slice(0, FIRST_REVIEWS)).map((review) => (
                <ReviewCard key={review.id} review={review} />
              ))}
              {!allReviews && reviews.data.items.length > FIRST_REVIEWS ? (
                <Button label={`${t('core.showAll')} (${reviewCount})`} variant="ghost" onPress={() => setAllReviews(true)} />
              ) : null}
            </View>
          ) : !reviews.isLoading ? (
            <Text style={small}>{t('core.noReviews')}</Text>
          ) : null}
        </View>

        <Card>
          <Fold title={t('core.contact')}>
            <Text style={small}>{t('core.contactNote')}</Text>
            {contact.data?.phone ? (
              <Button
                label={contact.data.phone}
                variant="secondary"
                onPress={() => void Linking.openURL(`tel:${contact.data.phone!.replace(/[^\d+]/g, '')}`)}
              />
            ) : null}
            {contact.data?.email ? (
              <Button label={contact.data.email} variant="secondary" onPress={() => void Linking.openURL(`mailto:${contact.data.email}`)} />
            ) : null}
            {!contact.data && authStatus === 'authenticated' ? (
              <Button label={t('core.contact')} variant="secondary" size="sm" loading={contact.isPending} onPress={() => contact.mutate()} />
            ) : null}
          </Fold>
          {data.serviceAreas?.length ? (
            <Fold title={t('core.whereTheyWork')}>
              {data.serviceAreas.map((area) => <Text key={area.id} style={small}>{area.label} · {area.radiusKm} km</Text>)}
            </Fold>
          ) : null}
          {data.experiences?.length ? (
            <Fold title={t('core.workExperience')}>
              {data.experiences.map((item) => (
                <View key={item.id}>
                  <Text style={[typography.bodyStrong, { color: colors.text }]}>{item.title}</Text>
                  <Text style={small}>{[item.company, period(item)].filter(Boolean).join(' · ')}</Text>
                </View>
              ))}
            </Fold>
          ) : null}
          {data.educations?.length ? (
            <Fold title={t('core.education')}>
              {data.educations.map((item) => (
                <View key={item.id}>
                  <Text style={[typography.bodyStrong, { color: colors.text }]}>
                    {[item.degree, item.fieldOfStudy].filter(Boolean).join(' · ') || item.school}
                  </Text>
                  <Text style={small}>{[item.school, period(item)].filter(Boolean).join(' · ')}</Text>
                </View>
              ))}
            </Fold>
          ) : null}
        </Card>
        <Button
          label={t('core.reportProblem')}
          variant="ghost"
          size="sm"
          onPress={() => router.push({ pathname: '/reports', params: { providerId: id } })}
        />
      </ScrollView>

      <View style={[styles.bar, { backgroundColor: colors.surface, borderTopColor: colors.border }]}>
        {cheapest ? (
          <View style={styles.fill}>
            <Text style={[typography.caption, { color: colors.textMuted }]}>{t('core.from')}</Text>
            <Text style={[typography.bodyStrong, { color: colors.text }]} numberOfLines={1}>{money(cheapest.basePrice, cheapest.currency)}</Text>
          </View>
        ) : null}
        <Button label={t('core.message')} variant="secondary" loading={chat.isPending} onPress={message} />
        <Button label={t('core.askPrice')} onPress={() => ask()} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: { padding: spacing.lg, gap: spacing.xl, paddingBottom: spacing.xxxl },
  fill: { flex: 1, minWidth: 0 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  top: { alignItems: 'flex-start', gap: spacing.lg },
  tight: { gap: spacing.xs },
  stack: { gap: spacing.md },
  list: { padding: 0, gap: 0 },
  service: { padding: spacing.lg, gap: spacing.sm },
  bar: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm, padding: spacing.md, borderTopWidth: borderWidth.thin },
});
