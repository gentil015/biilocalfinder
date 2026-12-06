import { useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  CalendarClock,
  Heart,
  MapPin,
  MessageCircle,
  Phone,
  Shield,
  Sparkles,
  Star,
} from '@/src/components/icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { Image } from 'expo-image';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/src/components/ui/Typography';
import { useMoneyLabel, usePricingLabel } from '@/src/components/domain/Pricing';
import { ProviderServicesCatalogue } from '@/src/components/domain/ProviderServicesCatalogue';
import { ReviewCard } from '@/src/components/domain/ReviewCard';
import { AvailabilityBadge, AvailabilityDetails, Avatar, Badge, VerificationBadge } from '@/src/components/ui/Badges';
import { BottomSheet } from '@/src/components/ui/BottomSheet';
import { Button } from '@/src/components/ui/Button';
import { Card, SectionHeader } from '@/src/components/ui/Card';
import { AppScreenHeader } from '@/src/components/ui/AppScreenHeader';
import { IconButton } from '@/src/components/ui/IconButton';
import { Notice } from '@/src/components/ui/Notice';
import { SegmentedControl } from '@/src/components/ui/SegmentedControl';
import { ListSkeleton, ProfileSkeleton } from '@/src/components/ui/Skeleton';
import { Screen } from '@/src/components/ui/Screen';
import { EmptyState, ErrorState } from '@/src/components/ui/States';
import { categoryImageForText } from '@/src/constants/marketplace';
import { useI18n } from '@/src/i18n';
import { discoveryApi } from '@/src/services/api/endpoints/discovery';
import { messagingApi } from '@/src/services/api/endpoints/messaging';
import { toApiError } from '@/src/services/api/errors';
import { queryKeys, useFavorites, useProvider, useProviderReviews, useReviewSummary } from '@/src/hooks/queries';
import type {
  ProviderEducation,
  ProviderExperience,
  ProviderPortfolio,
} from '@/src/types/api';
import { useTheme } from '@/src/theme/ThemeProvider';
import { elevation } from '@/src/theme/elevation';
import { radius, spacing, typography } from '@/src/theme/metrics';
import { useAuthStore } from '@/src/stores/auth.store';
import {
  formatAddress,
  formatBusinessName,
  formatCategoryName,
  formatDate,
  formatServiceTitle,
  humanize,
} from '@/src/utils/format';

type ProfileTab = 'overview' | 'services' | 'reviews';

const PROVIDER_TYPE_LABELS: Record<string, string> = {
  INDIVIDUAL: 'Independent professional',
  TEAM: 'Team',
  BUSINESS: 'Business',
  AGENCY: 'Agency',
};

function providerTypeLabel(type?: string | null): string {
  if (!type) return 'Local provider';
  return PROVIDER_TYPE_LABELS[type] ?? 'Local provider';
}

function displayDate(value?: string | null): string {
  if (!value) return '';
  return /^\d{4}-\d{2}-\d{2}/.test(value) ? formatDate(value) : value;
}

function periodLabel(start?: string | null, end?: string | null, current?: boolean | null): string {
  return [displayDate(start), current ? 'Present' : displayDate(end)].filter(Boolean).join(' – ');
}

export default function ProviderDetailScreen() {
  const { id, startConversation } = useLocalSearchParams<{ id: string; startConversation?: string }>();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { colors } = useTheme();
  const { t } = useI18n();
  const authStatus = useAuthStore((state) => state.status);
  const user = useAuthStore((state) => state.user);
  const handledStartConversation = useRef(false);
  const money = useMoneyLabel();
  const pricingLabel = usePricingLabel();
  const [tab, setTab] = useState<ProfileTab>('overview');
  const [notice, setNotice] = useState<string | null>(null);
  const [contactDetails, setContactDetails] = useState<{ phone?: string | null; email?: string | null } | null>(null);
  const [showContact, setShowContact] = useState(false);
  const [selectedOfferingId, setSelectedOfferingId] = useState<string | undefined>();
  const provider = useProvider(id);
  const reviews = useProviderReviews(id);
  const reviewSummary = useReviewSummary(id);
  const favorites = useFavorites();
  const isFavorite = Boolean(favorites.data?.some((item) => item.id === id));

  const favoriteMutation = useMutation({
    mutationFn: async () => {
      if (isFavorite) await discoveryApi.removeFavorite(id!);
      else await discoveryApi.addFavorite(id!);
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.favorites }),
    onError: (error) => setNotice(toApiError(error).message),
  });

  const messageMutation = useMutation({
    mutationFn: () => messagingApi.createConversation(id!),
    onSuccess: (conversation) => router.push({ pathname: '/messages/[id]', params: { id: conversation.id } }),
    onError: (error) => setNotice(toApiError(error).message),
  });

  useEffect(() => {
    if (
      startConversation !== '1' ||
      authStatus !== 'authenticated' ||
      user?.role !== 'CLIENT' ||
      handledStartConversation.current
    ) {
      return;
    }
    handledStartConversation.current = true;
    messageMutation.mutate();
  }, [authStatus, messageMutation.mutate, startConversation, user?.role]);

  const handleMessageProvider = () => {
    if (authStatus === 'loading') return;
    if (authStatus !== 'authenticated') {
      router.push({ pathname: '/login', params: { messageProviderId: id! } });
      return;
    }
    if (user?.role !== 'CLIENT') {
      setNotice(t('messaging.providerCannotStart'));
      return;
    }
    setNotice(null);
    messageMutation.mutate();
  };

  const contactMutation = useMutation({
    mutationFn: () => discoveryApi.providerContact(id!),
    onSuccess: (contact) => {
      setNotice(null);
      if (!contact.phone && !contact.email) {
        setNotice('No contact details are available yet.');
        return;
      }
      setContactDetails(contact);
      setShowContact(true);
    },
    onError: () => setNotice('Contact details unlock after a booking is accepted.'),
  });

  const data = provider.data;
  const offerings = data?.serviceOfferings?.length ? data.serviceOfferings : (data?.services ?? []);
  const summary = reviewSummary.data ?? data?.reviewSummary ?? null;
  const activeOffering = useMemo(
    () => offerings.find((offering) => offering.id === selectedOfferingId) ?? offerings[0],
    [offerings, selectedOfferingId],
  );
  const serviceId = activeOffering?.service?.id ?? offerings[0]?.service?.id;
  const serviceOfferingId = activeOffering?.id;

  if (provider.isLoading) {
    return <Screen><AppScreenHeader title="Provider" /><ProfileSkeleton /><ListSkeleton rows={2} /></Screen>;
  }
  if (provider.isError || !data) {
    return <Screen><AppScreenHeader title="Provider" /><ErrorState message="This provider profile could not be loaded." onRetry={() => void provider.refetch()} /></Screen>;
  }

  const displayBusinessName = formatBusinessName(data.businessName);
  const locationLabel = [data.location?.label, data.location?.city, data.city]
    .map(formatAddress)
    .filter(Boolean)
    .join(', ') || (data.serviceAreas?.length ? `Serves ${data.serviceAreas.length} area${data.serviceAreas.length === 1 ? '' : 's'}` : null);
  const responsePct = data.responseRateSummary?.percentage;
  const distribution = Object.entries(summary?.distribution ?? {}).filter(([, count]) => typeof count === 'number');
  const subratings = Object.entries(summary?.subratings ?? {}).filter(([, value]) => typeof value === 'number');
  const pricedOffering = offerings
    .filter((offering) => offering.basePrice != null && Number.isFinite(Number(offering.basePrice)))
    .sort((a, b) => Number(a.basePrice) - Number(b.basePrice))[0];
  const heroPrice = pricedOffering
    ? t('pricing.fromAmount', { amount: money(pricedOffering.basePrice, pricedOffering.currency) })
    : t('pricing.discuss');
  const ratingSource = typeof data.rating === 'number' && data.rating > 0 ? data.rating : summary?.average;
  const rating = typeof ratingSource === 'number' && Number.isFinite(ratingSource) && ratingSource > 0 ? ratingSource : null;
  const reviewCount = typeof data.reviewCount === 'number' ? data.reviewCount : summary?.total;
  const activeOfferingName = formatServiceTitle(activeOffering?.title ?? activeOffering?.service?.name);
  const portfolioCover = data.portfolios
    ?.flatMap((portfolio) => portfolio.images ?? [])
    .map((image) => image.url ?? image.storageKey)
    .find((uri): uri is string => Boolean(uri));
  const heroImage = portfolioCover
    ? { uri: portfolioCover }
    : categoryImageForText(
        [
          displayBusinessName,
          data.description,
          data.bio,
          ...offerings.map((offering) => `${offering.title ?? ''} ${offering.service?.name ?? ''}`),
        ]
          .filter(Boolean)
          .join(' '),
      );

  return (
    <Screen padded={false} edges={['top', 'bottom']}>
      <ScrollView stickyHeaderIndices={[1]} contentContainerStyle={styles.scrollContent}>
        <View style={[styles.heroWrap, { backgroundColor: colors.primaryDark }]}>
          <Image source={heroImage} style={StyleSheet.absoluteFill} contentFit="cover" cachePolicy="memory-disk" transition={200} />
          <View style={styles.heroOverlay} />
          <View style={styles.heroGlow} />
          <View style={styles.heroTop}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Go back"
              onPress={() => router.back()}
              style={({ pressed }) => [styles.heroAction, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }, elevation.subtle, pressed && styles.pressed]}
            >
              <ArrowLeft size={20} color={colors.text} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={isFavorite ? 'Remove favorite' : 'Add favorite'}
              accessibilityState={{ selected: isFavorite, disabled: favoriteMutation.isPending }}
              disabled={favoriteMutation.isPending}
              onPress={() => favoriteMutation.mutate()}
              style={({ pressed }) => [styles.heroAction, { backgroundColor: colors.surfaceElevated, borderColor: colors.border }, elevation.subtle, pressed && styles.pressed]}
            >
              <Heart size={20} color={isFavorite ? colors.danger : colors.text} fill={isFavorite ? colors.danger : 'transparent'} />
            </Pressable>
          </View>
          <View style={styles.hero}>
            {data.logoUrl ? (
              <Image source={{ uri: data.logoUrl }} style={styles.heroAvatar} contentFit="cover" />
            ) : (
              <Avatar uri={data.avatarUrl} name={displayBusinessName} size={88} />
            )}
            <View style={styles.heroIdentity}>
              <Text style={[typography.eyebrow, { color: colors.gold }]}>{providerTypeLabel(data.providerType)}</Text>
              <Text style={[typography.h1, { color: colors.white }]} numberOfLines={2}>{displayBusinessName}</Text>
              <View style={styles.badges}>
                <VerificationBadge
                  status={data.verificationStatus}
                  adminVerified={data.adminVerified}
                />
                <AvailabilityBadge status={data.availabilityStatus} />
                {data.businessVerified ? <Badge label="Business verified" tone="success" /> : null}
              </View>
              <View style={styles.heroMeta}>
                {rating != null ? (
                  <View style={styles.heroPill}>
                    <Star size={14} color={colors.gold} fill={colors.gold} />
                    <Text style={[typography.caption, { color: colors.white, fontWeight: '700' }]}>
                      {rating.toFixed(1)}{typeof reviewCount === 'number' ? ` · ${reviewCount} reviews` : ''}
                    </Text>
                  </View>
                ) : (
                  <View style={styles.heroPill}><Text style={[typography.caption, { color: 'rgba(255,255,255,0.76)' }]}>New on BII LocalFinder</Text></View>
                )}
                {locationLabel ? (
                  <View style={styles.heroPill}>
                    <MapPin size={14} color="rgba(255,255,255,0.8)" />
                    <Text style={[typography.caption, { color: 'rgba(255,255,255,0.82)' }]} numberOfLines={1}>{locationLabel}</Text>
                  </View>
                ) : null}
              </View>
            </View>
          </View>
          <View style={styles.heroStats}>
            <View style={styles.heroStat}>
              <Text style={[typography.h3, { color: colors.white }]} numberOfLines={1}>
                {typeof data.yearsOfExperience === 'number' ? `${data.yearsOfExperience} yrs` : 'New'}
              </Text>
              <Text style={[typography.caption, styles.heroStatLabel]}>Experience</Text>
            </View>
            <View style={[styles.heroStat, styles.heroStatBorder]}>
              <Text style={[typography.h3, { color: colors.white }]} numberOfLines={1}>
                {typeof data.completedJobCount === 'number' ? String(data.completedJobCount) : '—'}
              </Text>
              <Text style={[typography.caption, styles.heroStatLabel]}>Jobs done</Text>
            </View>
            <View style={[styles.heroStat, styles.heroStatBorder]}>
              <Text style={[typography.h3, { color: colors.white }]} numberOfLines={1}>
                {responsePct != null ? `${Math.round(responsePct)}%` : '—'}
              </Text>
              <Text style={[typography.caption, styles.heroStatLabel]}>Response</Text>
            </View>
          </View>
          <View style={styles.heroFooter}>
            <View>
              <Text style={[typography.caption, { color: 'rgba(255,255,255,0.62)' }]}>{t('pricing.startingPrice')}</Text>
              <Text style={[typography.bodyStrong, { color: colors.white }]}>{heroPrice}</Text>
            </View>
            <Pressable onPress={() => setTab('services')} style={styles.heroLink} hitSlop={8}>
              <Text style={[typography.caption, { color: colors.white, fontWeight: '700' }]}>View services</Text>
              <ArrowRight size={15} color={colors.white} />
            </Pressable>
          </View>
        </View>

        <View style={[styles.tabsWrap, { backgroundColor: colors.surface, borderBottomColor: colors.border }]}>
          <SegmentedControl
            options={[
              { label: 'Overview', value: 'overview' },
              { label: `Services · ${offerings.length}`, value: 'services' },
              { label: typeof reviewCount === 'number' ? `Reviews · ${reviewCount}` : 'Reviews', value: 'reviews' },
            ]}
            value={tab}
            onChange={setTab}
          />
        </View>

        <View style={styles.content}>
          {notice ? <Notice message={notice} tone="warning" /> : null}

          {tab === 'overview' ? (
            <>
              <Card variant="muted">
                <View style={styles.cardHeading}>
                  <View style={[styles.iconTile, { backgroundColor: colors.primarySoft }]}>
                    <Sparkles size={16} color={colors.primaryDark} />
                  </View>
                  <View style={{ flex: 1, gap: spacing.xs }}>
                    <Text style={[typography.eyebrow, { color: colors.primary }]}>ABOUT</Text>
                    <Text style={[typography.h3, { color: colors.text }]}>What you can expect</Text>
                  </View>
                </View>
                <Text style={[typography.small, { color: colors.textSecondary }]}>
                  {data.description || data.bio || 'This provider has not added a description yet. Send a free request to ask about their services and availability.'}
                </Text>
              </Card>

              <View>
                <SectionHeader title="Quick facts" subtitle="The details buyers check most" />
                <Card variant="muted">
                  <InfoRow icon={<MapPin size={16} color={colors.primary} />} label="Location" value={locationLabel ?? 'Not set'} />
                  <InfoRow icon={<CalendarClock size={16} color={colors.primary} />} label="Availability" value={data.availability?.nextAvailableLabel ?? data.availability?.todayHours ?? data.availabilityStatus ?? 'Not set'} />
                  {data.serviceAreas?.length ? (
                    <InfoRow
                      icon={<Shield size={16} color={colors.primary} />}
                      label="Service areas"
                      value={data.serviceAreas.slice(0, 3).map((area) => area.label).filter(Boolean).join(', ') || `${data.serviceAreas.length} areas`}
                    />
                  ) : null}
                  {activeOfferingName ? <InfoRow icon={<Sparkles size={16} color={colors.primary} />} label="Popular service" value={activeOfferingName} /> : null}
                </Card>
              </View>

              <View>
                <SectionHeader title="How booking works" subtitle="No payment is taken on BII LocalFinder" />
                <Card>
                  {[
                    { icon: MessageCircle, title: 'Send a free request', body: 'Tell the provider what you need and when.' },
                    { icon: CalendarClock, title: 'Review the quote', body: 'Ask questions, then accept only if it fits.' },
                    { icon: BadgeCheck, title: 'Book with confidence', body: 'Contact details unlock after acceptance.' },
                  ].map((step, index) => (
                    <ProcessStep
                      key={step.title}
                      step={step}
                      index={index}
                      icon={<step.icon size={16} color={colors.primaryDark} />}
                    />
                  ))}
                </Card>
              </View>

              {data.portfolios?.length ? (
                <View>
                  <SectionHeader title="Recent work" subtitle={`${data.portfolios.length} project${data.portfolios.length === 1 ? '' : 's'}`} />
                  <View style={{ gap: spacing.sm }}>
                    {data.portfolios.slice(0, 3).map((portfolio: ProviderPortfolio) => {
                      const images = portfolio.images ?? [];
                      return (
                        <Card key={portfolio.id} variant="muted">
                          {portfolio.title ? <Text style={[typography.bodyStrong, { color: colors.text }]}>{portfolio.title}</Text> : null}
                          {portfolio.service?.name ? <Text style={[typography.caption, { color: colors.primary }]}>{formatServiceTitle(portfolio.service.name)}</Text> : null}
                          {portfolio.description ? <Text style={[typography.small, { color: colors.textSecondary }]} numberOfLines={3}>{portfolio.description}</Text> : null}
                          {images.length ? (
                            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.portfolioImages}>
                              {images.slice(0, 6).map((image) => {
                                const uri = image.url ?? image.storageKey;
                                if (!uri) return null;
                                return <Image key={image.id} source={{ uri }} style={styles.portfolioImage} contentFit="cover" cachePolicy="memory-disk" />;
                              })}
                            </ScrollView>
                          ) : null}
                          {portfolio.isBeforeAfter ? <Badge label="Before & after" tone="accent" /> : null}
                        </Card>
                      );
                    })}
                  </View>
                </View>
              ) : null}

              {data.experiences?.length ? (
                <View>
                  <SectionHeader title="Experience" />
                  <View style={{ gap: spacing.sm }}>
                    {data.experiences.map((experience: ProviderExperience) => {
                      const title = [experience.title, experience.company].filter(Boolean).join(' · ');
                      const period = periodLabel(experience.startDate, experience.endDate, experience.isCurrent);
                      if (!title && !period && !experience.description) return null;
                      return (
                        <Card key={experience.id} variant="muted">
                          {title ? <Text style={[typography.bodyStrong, { color: colors.text }]}>{title}</Text> : null}
                          {period ? <Text style={[typography.caption, { color: colors.primary }]}>{period}</Text> : null}
                          {experience.description ? <Text style={[typography.small, { color: colors.textSecondary }]} numberOfLines={3}>{experience.description}</Text> : null}
                        </Card>
                      );
                    })}
                  </View>
                </View>
              ) : null}

              {data.educations?.length ? (
                <View>
                  <SectionHeader title="Education" />
                  <View style={{ gap: spacing.sm }}>
                    {data.educations.map((education: ProviderEducation) => {
                      const title = [education.degree, education.fieldOfStudy].filter(Boolean).join(' in ') || education.school;
                      const period = periodLabel(education.startDate, education.endDate, education.isCurrent);
                      if (!title && !period && !education.description) return null;
                      return (
                        <Card key={education.id} variant="muted">
                          {title ? <Text style={[typography.bodyStrong, { color: colors.text }]}>{title}</Text> : null}
                          {education.school && education.school !== title ? <Text style={[typography.small, { color: colors.textSecondary }]}>{education.school}</Text> : null}
                          {period ? <Text style={[typography.caption, { color: colors.primary }]}>{period}</Text> : null}
                        </Card>
                      );
                    })}
                  </View>
                </View>
              ) : null}
            </>
          ) : null}

          {tab === 'services' ? (
            <>
              <Card variant="muted">
                <SectionHeader title="Choose a service" subtitle="Your selection is included in the request" />
                <Text style={[typography.bodyStrong, { color: colors.text }]}>{activeOfferingName ?? 'Custom service request'}</Text>
                <Text style={[typography.small, { color: colors.primaryDark }]}>{pricingLabel(activeOffering)}</Text>
              </Card>

              <ProviderServicesCatalogue
                providerId={id!}
                offerings={offerings}
                selectedId={activeOffering?.id}
                onSelect={(offeringId) => setSelectedOfferingId(offeringId)}
                onBook={(offering) => router.push({
                  pathname: '/request/new',
                  params: {
                    providerId: id!,
                    ...(offering.service?.id ? { serviceId: offering.service.id } : serviceId ? { serviceId } : {}),
                    serviceOfferingId: offering.id,
                  },
                })}
              />

              <View>
                <SectionHeader title="Availability" />
                <Card variant="muted">
                  <View style={styles.row}>
                    <Text style={[typography.bodyStrong, { color: colors.text, flex: 1 }]}>Current status</Text>
                    <AvailabilityBadge status={data.availabilityStatus} />
                  </View>
                  <AvailabilityDetails
                    nextAvailableLabel={data.availability?.nextAvailableLabel}
                    todayHours={data.availability?.todayHours}
                  />
                </Card>
              </View>
            </>
          ) : null}

          {tab === 'reviews' ? (
            <View>
              <SectionHeader title="Client reviews" subtitle={typeof reviewCount === 'number' ? `${reviewCount} total` : 'Not enough data yet'} />
              {summary ? (
                <Card variant="muted">
                  <View style={styles.reviewHero}>
                    <Text style={[typography.metric, { color: colors.primaryDark }]}>{rating?.toFixed(1) ?? '—'}</Text>
                    <View style={{ gap: spacing.xs }}>
                      <View style={styles.ratingStars}>
                        {[1, 2, 3, 4, 5].map((star) => (
                          <Star
                            key={star}
                            size={15}
                            color={rating != null && star <= Math.round(rating) ? colors.gold : colors.border}
                            fill={rating != null && star <= Math.round(rating) ? colors.gold : 'transparent'}
                          />
                        ))}
                      </View>
                      <Text style={[typography.caption, { color: colors.textMuted }]}>Only clients with completed bookings can review.</Text>
                    </View>
                  </View>
                  <View style={styles.summaryGrid}>
                    <SummaryStat label="Reviews" value={String(summary.total ?? 0)} />
                    <SummaryStat label="Verified" value={summary.verifiedCount != null ? String(summary.verifiedCount) : '—'} />
                    <SummaryStat label="With photos" value={summary.withPhotosCount != null ? String(summary.withPhotosCount) : '—'} />
                  </View>
                  {distribution.length ? (
                    <View style={styles.summaryRows}>
                      {distribution.map(([label, count]) => (
                        <View key={label} style={styles.summaryRow}>
                          <Text style={[typography.caption, { color: colors.textMuted, flex: 1 }]}>{humanize(label)}</Text>
                          <Text style={[typography.caption, { color: colors.text, fontWeight: '600' }]}>{count}</Text>
                        </View>
                      ))}
                    </View>
                  ) : null}
                  {subratings.length ? (
                    <View style={styles.summaryRows}>
                      {subratings.map(([label, value]) => (
                        <View key={label} style={styles.summaryRow}>
                          <Text style={[typography.caption, { color: colors.textMuted, flex: 1 }]}>{humanize(label)}</Text>
                          <Text style={[typography.caption, { color: colors.text, fontWeight: '600' }]}>{Number(value).toFixed(1)}</Text>
                        </View>
                      ))}
                    </View>
                  ) : null}
                </Card>
              ) : null}
              {reviews.isError ? (
                <ErrorState message="Reviews could not be loaded." onRetry={() => void reviews.refetch()} />
              ) : reviews.isLoading ? (
                <ListSkeleton rows={2} />
              ) : reviews.data?.items.length ? (
                <View style={{ gap: spacing.sm }}>
                  {reviews.data.items.slice(0, 5).map((review) => <ReviewCard key={review.id} review={review} />)}
                </View>
              ) : (
                <EmptyState title="No reviews yet" message="Reviews appear here after completed bookings." />
              )}
            </View>
          ) : null}
        </View>
      </ScrollView>

      <BottomSheet visible={showContact} title="Contact details" onClose={() => setShowContact(false)}>
        <View style={{ gap: spacing.md }}>
          {contactDetails?.phone ? (
            <Button
              label={`Call ${contactDetails.phone}`}
              icon={<Phone size={16} />}
              onPress={() => void Linking.openURL(`tel:${contactDetails.phone!.replace(/[^\d+]/g, '')}`)}
              fullWidth
            />
          ) : null}
          {contactDetails?.email ? (
            <Button
              label={`Email ${contactDetails.email}`}
              variant="secondary"
              onPress={() => void Linking.openURL(`mailto:${contactDetails.email!}`)}
              fullWidth
            />
          ) : null}
          {!contactDetails?.phone && !contactDetails?.email ? (
            <Text style={[typography.small, { color: colors.textMuted }]}>No contact details are available yet.</Text>
          ) : null}
        </View>
      </BottomSheet>

      <View style={[styles.actionBar, { backgroundColor: colors.surfaceElevated, borderTopColor: colors.border }]}>
        <Button
          label={t('pricing.requestService')}
          onPress={() => router.push({ pathname: '/request/new', params: { providerId: id!, ...(serviceId ? { serviceId } : {}), ...(serviceOfferingId ? { serviceOfferingId } : {}) } })}
          style={{ flex: 1 }}
        />
        <IconButton
          icon={<MessageCircle size={20} />}
          label="Message provider"
          onPress={handleMessageProvider}
          disabled={authStatus === 'loading' || messageMutation.isPending}
        />
        <IconButton icon={<Phone size={20} />} label="View contact details" onPress={() => contactMutation.mutate()} disabled={contactMutation.isPending} />
      </View>
    </Screen>
  );
}

function SummaryStat({ label, value }: { label: string; value: string }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.summaryStat, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <Text style={[typography.caption, { color: colors.textMuted }]} numberOfLines={1}>{label}</Text>
      <Text style={[typography.bodyStrong, { color: colors.primaryDark }]}>{value}</Text>
    </View>
  );
}

function InfoRow({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.factRow}>
      <View style={styles.factIcon}>{icon}</View>
      <Text style={[typography.caption, { color: colors.textMuted, width: 92 }]}>{label}</Text>
      <Text style={[typography.small, { color: colors.text, flex: 1 }]} numberOfLines={2}>{value}</Text>
    </View>
  );
}

function ProcessStep({ step, index, icon }: { step: { title: string; body: string }; index: number; icon: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={styles.processRow}>
      <View style={[styles.processIcon, { backgroundColor: colors.primary }]}>
        <Text style={[typography.caption, { color: colors.white, fontWeight: '700' }]}>{index + 1}</Text>
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={[typography.bodyStrong, { color: colors.text }]}>{step.title}</Text>
        <Text style={[typography.caption, { color: colors.textMuted }]}>{step.body}</Text>
      </View>
      {icon}
      <ArrowRight size={14} color={colors.textMuted} />
    </View>
  );
}

const styles = StyleSheet.create({
  scrollContent: { paddingBottom: 110 },
  heroWrap: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xl,
    gap: spacing.lg,
    overflow: 'hidden',
    borderBottomLeftRadius: radius.xl,
    borderBottomRightRadius: radius.xl,
  },
  heroOverlay: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(4, 38, 29, 0.78)' },
  heroGlow: {
    position: 'absolute',
    width: 260,
    height: 260,
    borderRadius: 130,
    backgroundColor: 'rgba(216, 166, 78, 0.2)',
    top: -130,
    right: -80,
  },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  heroAction: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.md, borderWidth: 1 },
  hero: { flexDirection: 'row', gap: spacing.md, alignItems: 'center' },
  heroAvatar: { width: 88, height: 88, borderRadius: radius.xl, backgroundColor: 'rgba(255,255,255,0.15)', borderWidth: 2, borderColor: 'rgba(255,255,255,0.35)' },
  heroIdentity: { flex: 1, gap: spacing.xs, minWidth: 0 },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  heroMeta: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: 2 },
  heroPill: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 4 },
  heroStats: { flexDirection: 'row', backgroundColor: 'rgba(255,255,255,0.1)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.14)', borderRadius: radius.lg, paddingVertical: spacing.md },
  heroStat: { flex: 1, alignItems: 'center', gap: 1, paddingHorizontal: spacing.xs },
  heroStatBorder: { borderLeftWidth: 1, borderLeftColor: 'rgba(255,255,255,0.14)' },
  heroStatLabel: { color: 'rgba(255,255,255,0.7)', textAlign: 'center' },
  heroFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.12)', paddingTop: spacing.md },
  heroLink: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: spacing.xs },
  tabsWrap: { paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, borderBottomWidth: 1 },
  content: { paddingHorizontal: spacing.lg, paddingTop: spacing.lg, gap: spacing.lg },
  cardHeading: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  iconTile: { width: 40, height: 40, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  row: { flexDirection: 'row', gap: spacing.md, alignItems: 'center' },
  factRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  factIcon: { width: 24, alignItems: 'center', justifyContent: 'center' },
  processRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  processIcon: { width: 28, height: 28, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  reviewHero: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  ratingStars: { flexDirection: 'row', gap: 3 },
  summaryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  summaryStat: { flex: 1, minWidth: 72, borderWidth: 1, borderRadius: radius.sm, padding: spacing.sm, gap: spacing.xs },
  summaryRows: { gap: spacing.xs },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.md },
  portfolioImages: { gap: spacing.sm },
  portfolioImage: { width: 118, height: 92, borderRadius: radius.sm },
  actionBar: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', gap: spacing.sm, padding: spacing.lg, borderTopWidth: 1 },
  pressed: { opacity: 0.72 },
});
