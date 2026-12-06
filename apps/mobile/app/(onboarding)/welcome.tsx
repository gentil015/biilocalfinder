import { ArrowRight, BadgeCheck, MessageCircle, Search, ShieldCheck, Sparkles, Wallet } from '@/src/components/icons';
import { useRouter } from 'expo-router';
import { Image, StyleSheet, View } from 'react-native';
import { Text } from '@/src/components/ui/Typography';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Screen } from '@/src/components/ui/Screen';
import { MARKETPLACE_HERO_IMAGE } from '@/src/constants/marketplace';
import { useAppStore } from '@/src/stores/app.store';
import { useTheme } from '@/src/theme/ThemeProvider';
import { radius, spacing, typography } from '@/src/theme/metrics';
import { elevation } from '@/src/theme/elevation';

const steps = [
  {
    icon: Search,
    title: 'Find the right professional',
    body: 'Search trusted local providers by service, category and location.',
  },
  {
    icon: MessageCircle,
    title: 'Request and compare quotes',
    body: 'Describe the job, receive offers and chat before you commit.',
  },
  {
    icon: BadgeCheck,
    title: 'Hire with confidence',
    body: 'Track the work, review completed jobs and build lasting trust.',
  },
];

const trustPoints = [
  { icon: ShieldCheck, label: 'Verified providers' },
  { icon: Wallet, label: 'Direct payment' },
  { icon: BadgeCheck, label: 'Real reviews' },
];

export default function WelcomeScreen() {
  const router = useRouter();
  const { colors } = useTheme();

  const goTo = async (route: '/register' | '/login') => {
    await useAppStore.getState().completeOnboarding();
    router.push(route);
  };

  return (
    <Screen padded={false} contentStyle={styles.content}>
      <View style={[styles.hero, { backgroundColor: colors.primaryDark }]}>
        <Image source={MARKETPLACE_HERO_IMAGE} style={StyleSheet.absoluteFill} resizeMode="cover" />
        <View style={styles.heroOverlay} />
        <View style={styles.heroGlow} />
        <View style={styles.heroContent}>
          <View style={styles.brand}>
            <View style={[styles.brandIcon, { backgroundColor: 'rgba(216,166,78,0.18)', borderColor: 'rgba(216,166,78,0.35)' }]}>
              <Sparkles size={14} color={colors.gold} />
            </View>
            <Text style={[typography.eyebrow, styles.brandText, { color: colors.white }]}>
              BII LOCALFINDER
            </Text>
          </View>

          <View style={styles.heroCopy}>
            <Text style={[typography.display, styles.heroTitle, { color: colors.white }]}>
              Trusted local services,{'\n'}right where you are.
            </Text>
            <Text style={[typography.body, styles.heroBody, { color: 'rgba(255,255,255,0.84)' }]}>
              Find reliable professionals, compare quotes, and get the job done with confidence.
            </Text>
          </View>

          <View style={styles.trustRow}>
            {trustPoints.map((point) => (
              <View key={point.label} style={styles.trustPill}>
                <point.icon size={13} color={colors.gold} />
                <Text style={[typography.caption, { color: 'rgba(255,255,255,0.9)' }]}>{point.label}</Text>
              </View>
            ))}
          </View>
        </View>
      </View>

      <View style={styles.body}>
        <View style={styles.sectionIntro}>
          <Text style={[typography.eyebrow, { color: colors.primaryDark }]}>HOW IT WORKS</Text>
          <Text style={[typography.h2, { color: colors.text }]}>Get help in three simple steps</Text>
          <Text style={[typography.small, { color: colors.textSecondary }]}>
            A simple way to connect with the right professional for any job.
          </Text>
        </View>

        <Card variant="elevated" style={styles.stepsCard}>
          <View style={styles.steps}>
            {steps.map((step, index) => (
              <View key={step.title} style={[styles.step, index < steps.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.border, paddingBottom: spacing.md }]}>
                <View style={styles.stepLeft}>
                  <View style={[styles.stepNumber, { backgroundColor: colors.primarySoft }]}>
                    <Text style={[typography.caption, { color: colors.primaryDark, fontWeight: '700' }]}>{index + 1}</Text>
                  </View>
                  <View style={[styles.stepIcon, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]}>
                    <step.icon size={18} color={colors.primaryDark} />
                  </View>
                </View>
                <View style={styles.stepText}>
                  <Text style={[typography.bodyStrong, { color: colors.text }]}>{step.title}</Text>
                  <Text style={[typography.small, { color: colors.textSecondary }]}>{step.body}</Text>
                </View>
              </View>
            ))}
          </View>
        </Card>

        <View style={[styles.promise, { backgroundColor: colors.primarySoft, borderColor: colors.border }]}>
          <ShieldCheck size={18} color={colors.primaryDark} />
          <Text style={[typography.small, { color: colors.textSecondary, flex: 1 }]}>
            Built for customers and providers across Rwanda and beyond.
          </Text>
        </View>

        <View style={styles.actions}>
          <Button
            label="Create an account"
            onPress={() => goTo('/register')}
            icon={<ArrowRight size={18} color={colors.textOnPrimary} />}
            fullWidth
          />
          <Button label="Sign in" variant="secondary" onPress={() => goTo('/login')} fullWidth />
          <Text style={[typography.caption, { color: colors.textMuted, textAlign: 'center' }]}>
            By continuing, you join a trusted local services marketplace.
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
