import { ArrowRight, BadgeCheck, Languages, MessageCircle, Search, ShieldCheck, Wallet } from '@/src/components/icons';
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { HeroTag } from '@/src/components/layout/PageHero';
import { Button } from '@/src/components/ui/Button';
import { Press } from '@/src/components/ui/Press';
import { Rise } from '@/src/components/ui/Rise';
import { Screen } from '@/src/components/ui/Screen';
import { Text } from '@/src/components/ui/Typography';
import { useI18n, type TranslationKey } from '@/src/i18n';
import { useAppStore } from '@/src/stores/app.store';
import { useTheme } from '@/src/theme/ThemeProvider';
import { hit, radius, spacing, typography } from '@/src/theme/metrics';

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
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const { t, localeName } = useI18n();

  const goTo = async (route: '/register' | '/login' | '/home') => {
    await useAppStore.getState().completeOnboarding();
    if (route === '/home') router.replace(route);
    else router.push(route);
  };

  return (
    <Screen padded={false}>
      <View style={[styles.hero, { minHeight: height - insets.top }]}>
        <View style={[styles.photo, { minHeight: Math.max(180, height * (height < 760 ? 0.24 : 0.4)), backgroundColor: colors.surface }]}>
          <Image source={require('../../assets/rooms/welcome.webp')} style={StyleSheet.absoluteFill} contentFit="cover" contentPosition="bottom" accessible={false} />
          <View style={styles.top}>
            <View style={[styles.glass, styles.brand]}>
              <Text style={[typography.small, styles.white, styles.bold]} numberOfLines={1}>{t('welcome.brand')}</Text>
            </View>
            <Press
              accessibilityRole="button"
              accessibilityLabel={`${t('language.title')}: ${localeName}`}
              onPress={() => router.push('/settings/language')}
              style={styles.glass}
            >
              <Languages size={18} color={colors.white} />
              <Text style={[typography.small, styles.white, styles.bold]}>{localeName}</Text>
            </Press>
          </View>
        </View>

        <Rise style={styles.copy}>
          <Text accessibilityRole="header" style={[typography.hero, { color: colors.text }]}>{t('welcome.heroTitle')}</Text>
          <Text style={[typography.body, { color: colors.textMuted }]}>{t('welcome.heroBody')}</Text>
        </Rise>

        <Rise order={2} style={styles.actions}>
          <View style={styles.trust}>
            {trustPoints.map((point) => (
              <HeroTag key={point.labelKey} icon={<point.icon size={14} color={colors.text} />} label={t(point.labelKey)} />
            ))}
          </View>
          <Button label={t('core.findProvider')} iconAfter icon={<ArrowRight size={18} />} onPress={() => goTo('/home')} fullWidth />
          <Text style={[typography.small, styles.center, { color: colors.textMuted }]}>{t('core.noAccountNeeded')}</Text>
          <View style={styles.both}>
            <Button label={t('welcome.signIn')} variant="secondary" onPress={() => goTo('/login')} style={styles.half} />
            <Button label={t('welcome.createAccount')} variant="secondary" onPress={() => goTo('/register')} style={styles.half} />
          </View>
        </Rise>
      </View>

      <View style={styles.body}>
        <View style={styles.intro}>
          <Text style={[typography.h1, { color: colors.text }]}>{t('welcome.stepsTitle')}</Text>
          <Text style={[typography.body, { color: colors.textSecondary }]}>{t('welcome.stepsSubtitle')}</Text>
        </View>
        {steps.map((step, index) => {
          const [background, ink] = [
            [colors.surface, colors.text],
            [colors.gold, colors.onSun],
            [colors.night, colors.white],
          ][index];
          return (
            <View key={step.titleKey} style={[styles.step, { backgroundColor: background }]}>
              <View style={styles.bigIcon}>
                <step.icon size={150} color={ink} strokeWidth={1.2} opacity={0.12} />
              </View>
              <Text style={[typography.display, { color: ink }]}>{index + 1}</Text>
              <Text style={[typography.h2, { color: ink }]}>{t(step.titleKey)}</Text>
              <Text style={[typography.body, { color: ink }]}>{t(step.bodyKey)}</Text>
            </View>
          );
        })}
        <View style={styles.promise}>
          <ShieldCheck size={20} color={colors.success} />
          <Text style={[typography.small, styles.fill, { color: colors.textSecondary }]}>{t('welcome.promise')}</Text>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  hero: { padding: spacing.md, paddingBottom: spacing.xl, gap: spacing.xl },
  photo: { flexGrow: 1, borderRadius: radius.xl, overflow: 'hidden' },
  top: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm, padding: spacing.md },
  glass: {
    minHeight: hit.min,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    backgroundColor: 'rgba(20,14,10,0.55)',
  },
  brand: { flexShrink: 1, minWidth: 0 },
  white: { color: '#FFFFFF' },
  bold: { fontWeight: '600' },
  copy: { gap: spacing.sm, paddingHorizontal: spacing.xs },
  center: { textAlign: 'center' },
  both: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  half: { flexGrow: 1, paddingHorizontal: spacing.md },
  trust: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.xs },
  actions: { gap: spacing.md, paddingHorizontal: spacing.xs },
  body: { padding: spacing.lg, paddingTop: spacing.xxl, paddingBottom: spacing.xxxl, gap: spacing.md },
  intro: { gap: spacing.xs, marginBottom: spacing.sm },
  step: { borderRadius: radius.xl, padding: spacing.xl, gap: spacing.xs, overflow: 'hidden' },
  bigIcon: { position: 'absolute', right: -26, top: -14 },
  promise: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
});
