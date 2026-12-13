import { ArrowRight, BadgeCheck, ChevronRight, Languages, MessageCircle, Search, ShieldCheck, Sparkles, Wallet } from '@/src/components/icons';
import { useRouter } from 'expo-router';
import { Image, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/src/components/ui/Typography';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Screen } from '@/src/components/ui/Screen';
import { MARKETPLACE_HERO_IMAGE } from '@/src/constants/marketplace';
import { useI18n, type TranslationKey } from '@/src/i18n';
import { useAppStore } from '@/src/stores/app.store';
import { useTheme } from '@/src/theme/ThemeProvider';
import { radius, spacing, typography } from '@/src/theme/metrics';
import { elevation } from '@/src/theme/elevation';

type Step = { icon: typeof Search; titleKey: TranslationKey; bodyKey: TranslationKey };

// The copy lives in the shared catalog; the module-level list only references
// keys so the steps re-render in the active language.
const steps: Step[] = [
  {
    icon: Search,
    titleKey: 'welcome.step1.title',
    bodyKey: 'welcome.step1.body',
  },
  {
    icon: MessageCircle,
    titleKey: 'welcome.step2.title',
    bodyKey: 'welcome.step2.body',
  },
  {
    icon: BadgeCheck,
    titleKey: 'welcome.step3.title',
    bodyKey: 'welcome.step3.body',
  },
];

const trustPoints: { icon: typeof ShieldCheck; labelKey: TranslationKey }[] = [
  { icon: ShieldCheck, labelKey: 'welcome.trust.verified' },
  { icon: Wallet, labelKey: 'welcome.trust.payment' },
  { icon: BadgeCheck, labelKey: 'welcome.trust.reviews' },
];

export default function WelcomeScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { t, localeName } = useI18n();

  const goTo = async (route: '/register' | '/login') => {
    await useAppStore.getState().completeOnboarding();
    router.push(route);
  };

  return (
    <Screen padded={false} contentStyle={styles.content}>
      <View style={[styles.hero, { backgroundColor: colors.primaryDark }]}>
        <Image source={{ uri: MARKETPLACE_HERO_IMAGE }} style={StyleSheet.absoluteFill} resizeMode="cover" />
        <View style={styles.heroOverlay} />
        <View style={styles.heroGlow} />
        <View style={styles.heroContent}>
          <View style={styles.brand}>
            <View style={[styles.brandIcon, { backgroundColor: 'rgba(216,166,78,0.18)', borderColor: 'rgba(216,166,78,0.35)' }]}>
              <Sparkles size={14} color={colors.gold} />
            </View>
            <Text style={[typography.eyebrow, styles.brandText, { color: colors.white }]}>
              {t('welcome.brand')}
            </Text>
          </View>

          <View style={styles.heroCopy}>
            <Text style={[typography.display, styles.heroTitle, { color: colors.white }]}>
              {t('welcome.heroTitle')}
            </Text>
            <Text style={[typography.body, styles.heroBody, { color: 'rgba(255,255,255,0.84)' }]}>
              {t('welcome.heroBody')}
            </Text>
          </View>

          <View style={styles.trustRow}>
            {trustPoints.map((point) => (
              <View key={point.labelKey} style={styles.trustPill}>
                <point.icon size={13} color={colors.gold} />
                <Text style={[typography.caption, { color: 'rgba(255,255,255,0.9)' }]}>
                  {t(point.labelKey)}
                </Text>
              </View>
            ))}
          </View>
        </View>
      </View>

      <View style={styles.body}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('language.title')}
          onPress={() => router.push('/settings/language')}
          style={[styles.languageCard, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}
        >
          <View style={[styles.languageIcon, { backgroundColor: colors.primarySoft }]}>
            <Languages size={18} color={colors.primaryDark} />
          </View>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={[typography.bodyStrong, { color: colors.text }]}>
              {t('language.title')}: {localeName}
            </Text>
            <Text style={[typography.caption, { color: colors.textMuted }]}>{t('language.firstUseBody')}</Text>
          </View>
          <ChevronRight size={18} color={colors.textMuted} />
        </Pressable>

        <View style={styles.sectionIntro}>
          <Text style={[typography.eyebrow, { color: colors.primaryDark }]}>
            {t('welcome.howItWorks')}
          </Text>
          <Text style={[typography.h2, { color: colors.text }]}>{t('welcome.stepsTitle')}</Text>
          <Text style={[typography.small, { color: colors.textSecondary }]}>
            {t('welcome.stepsSubtitle')}
          </Text>
        </View>

        <Card variant="elevated" style={styles.stepsCard}>
          <View style={styles.steps}>
            {steps.map((step, index) => (
              <View
                key={step.titleKey}
                style={[
                  styles.step,
                  index < steps.length - 1 && {
                    borderBottomWidth: 1,
                    borderBottomColor: colors.border,
                    paddingBottom: spacing.md,
                  },
                ]}
              >
                <View style={styles.stepLeft}>
                  <View style={[styles.stepNumber, { backgroundColor: colors.primarySoft }]}>
                    <Text style={[typography.caption, { color: colors.primaryDark, fontWeight: '700' }]}>{index + 1}</Text>
                  </View>
                  <View style={[styles.stepIcon, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}>
                    <step.icon size={18} color={colors.primaryDark} />
                  </View>
                </View>
                <View style={styles.stepText}>
                  <Text style={[typography.bodyStrong, { color: colors.text }]}>
                    {t(step.titleKey)}
                  </Text>
                  <Text style={[typography.small, { color: colors.textSecondary }]}>
                    {t(step.bodyKey)}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        </Card>

        <View style={[styles.promise, { backgroundColor: colors.primarySoft, borderColor: colors.border }]}>
          <ShieldCheck size={18} color={colors.primaryDark} />
          <Text style={[typography.small, { color: colors.textSecondary, flex: 1 }]}>
            {t('welcome.promise')}
          </Text>
        </View>

        <View style={styles.actions}>
          <Button
            label={t('welcome.createAccount')}
            onPress={() => goTo('/register')}
            icon={<ArrowRight size={18} color={colors.textOnPrimary} />}
            fullWidth
          />
          <Button label={t('welcome.signIn')} variant="secondary" onPress={() => goTo('/login')} fullWidth />
          <Text style={[typography.caption, { color: colors.textMuted, textAlign: 'center' }]}>
            {t('welcome.termsNote')}
          </Text>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1 },
  hero: {
    minHeight: 340,
    justifyContent: 'flex-end',
    padding: spacing.xl,
    paddingTop: spacing.xxl,
    overflow: 'hidden',
  },
  heroOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(4, 38, 29, 0.68)',
  },
  heroGlow: {
    position: 'absolute',
    width: 260,
    height: 260,
    borderRadius: 130,
    backgroundColor: 'rgba(216, 166, 78, 0.16)',
    top: -90,
    right: -80,
  },
  heroContent: { gap: spacing.xl },
  brand: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  brandIcon: {
    width: 30,
    height: 30,
    borderRadius: radius.sm,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    borderWidth: 1,
  },
  brandText: { letterSpacing: 1.6 },
  heroCopy: { gap: spacing.sm },
  heroTitle: { maxWidth: 340 },
  heroBody: { maxWidth: 320 },
  trustRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.md },
  trustPill: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  body: { padding: spacing.xl, gap: spacing.lg },
  languageCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  languageIcon: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionIntro: { gap: spacing.xs },
  stepsCard: { paddingVertical: spacing.md },
  steps: { gap: spacing.md },
  step: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' as const },
  stepLeft: { alignItems: 'center', gap: spacing.xs },
  stepNumber: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepIcon: {
    width: 42,
    height: 42,
    borderRadius: radius.md,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    borderWidth: 1,
  },
  stepText: { flex: 1, gap: 3, paddingTop: 2 },
  promise: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  actions: { gap: spacing.md, marginTop: spacing.xs },
});
