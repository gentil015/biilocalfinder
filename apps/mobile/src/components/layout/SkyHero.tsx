import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ArrowLeft } from '@/src/components/icons';
import { SkyScene } from '@/src/components/layout/SkyScene';
import { Press } from '@/src/components/ui/Press';
import { Text } from '@/src/components/ui/Typography';
import { useI18n } from '@/src/i18n';
import { useTheme } from '@/src/theme/ThemeProvider';
import { hit, radius, spacing, typography } from '@/src/theme/metrics';

const HILLS = 90;

/**
 * The top of a main screen: big words on the sky. Use inside `<Screen sky padded={false}>`,
 * which carries the sky up behind the clock and battery.
 */
export function SkyHero({
  eyebrow,
  title,
  subtitle,
  back = false,
  card = false,
  action,
  leading,
  badges,
  children,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  back?: boolean;
  /** Rounded on all sides, for a page that keeps its own header. */
  card?: boolean;
  action?: ReactNode;
  /** Beside the title, such as a face. */
  leading?: ReactNode;
  badges?: ReactNode;
  children?: ReactNode;
}) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const router = useRouter();

  return (
    <View style={[styles.hero, card && styles.card]}>
      <SkyScene hills={HILLS} sun={46} height={0.84} />
      {back || eyebrow || action ? (
        <View style={styles.top}>
          {back ? <HeroIconButton icon={<ArrowLeft size={20} color={colors.white} />} label={t('common.back')} onPress={() => router.back()} /> : null}
          <Text style={[typography.bodyStrong, styles.fill, { color: colors.white }]} numberOfLines={1}>{eyebrow}</Text>
          {action}
        </View>
      ) : null}
      <View style={styles.row}>
        {leading}
        <View style={[styles.fill, styles.copy]}>
          <Text accessibilityRole="header" style={[leading ? typography.h1 : typography.display, { color: colors.white }]} numberOfLines={3}>
            {title}
          </Text>
          {subtitle ? <Text style={[typography.body, styles.soft]} numberOfLines={7}>{subtitle}</Text> : null}
          {badges ? <View style={styles.badges}>{badges}</View> : null}
        </View>
      </View>
      {children}
    </View>
  );
}

/** Up to three numbers on dark glass. */
export function HeroStats({ children }: { children: ReactNode }) {
  return <View style={styles.stats}>{children}</View>;
}

export function HeroStat({ value, label }: { value: string | number; label: string }) {
  const { colors } = useTheme();
  const words = String(value).length > 5;
  return (
    <View style={styles.stat}>
      <Text style={[words ? typography.bodyStrong : typography.metric, styles.center, { color: colors.white }]} numberOfLines={2}>{value}</Text>
      <Text style={[typography.caption, styles.soft, styles.center]} numberOfLines={2}>{label}</Text>
    </View>
  );
}

export function HeroIconButton({
  icon,
  label,
  onPress,
  disabled = false,
}: {
  icon: ReactNode;
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Press
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      hitSlop={6}
      onPress={onPress}
      style={[styles.iconButton, disabled && styles.disabled]}
    >
      {icon}
    </Press>
  );
}

/** A small label on the sky. */
export function HeroTag({ label, icon }: { label: string; icon?: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={styles.tag}>
      {icon}
      <Text style={[typography.caption, { color: colors.white }]} numberOfLines={1}>{label}</Text>
    </View>
  );
}

const GLASS = 'rgba(6, 18, 34, 0.42)';

const styles = StyleSheet.create({
  hero: {
    paddingHorizontal: spacing.lg + 4,
    paddingTop: spacing.lg,
    // Words end above the sun, so they stay easy to read.
    paddingBottom: HILLS + 12,
    gap: spacing.lg,
    overflow: 'hidden',
    borderBottomLeftRadius: radius.xl,
    borderBottomRightRadius: radius.xl,
  },
  card: { borderRadius: radius.xl, paddingTop: spacing.xl },
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: hit.min },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  fill: { flex: 1, minWidth: 0 },
  copy: { gap: spacing.xs },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.xs },
  soft: { color: 'rgba(255,255,255,0.86)' },
  center: { textAlign: 'center' },
  stats: { flexDirection: 'row', backgroundColor: GLASS, borderRadius: radius.lg, paddingVertical: spacing.md },
  stat: { flex: 1, alignItems: 'center', gap: 2, paddingHorizontal: spacing.xs },
  iconButton: {
    width: hit.min,
    height: hit.min,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.16)',
  },
  disabled: { opacity: 0.45 },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    maxWidth: '100%',
    backgroundColor: GLASS,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
  },
});
