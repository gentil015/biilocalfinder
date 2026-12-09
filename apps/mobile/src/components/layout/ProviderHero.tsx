import { Image } from 'expo-image';
import { type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/src/components/ui/Typography';
import { MARKETPLACE_HERO_IMAGE } from '@/src/constants/marketplace';
import { useTheme } from '@/src/theme/ThemeProvider';
import { elevation } from '@/src/theme/elevation';
import { radius, spacing, typography } from '@/src/theme/metrics';

/**
 * The provider-side counterpart to the customer hero. It keeps the same
 * imagery, gold accent and dark-green overlay so switching between the two
 * experiences feels like one product, while giving the workspace screens a
 * stronger, more professional header than a plain title row.
 */
export function ProviderHero({
  eyebrow = 'Provider workspace',
  title,
  subtitle,
  action,
  badges,
  children,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  action?: ReactNode;
  badges?: ReactNode;
  children?: ReactNode;
}) {
  const { colors } = useTheme();

  return (
    <View style={[styles.hero, { backgroundColor: colors.primaryDark }, elevation.raised]}>
      <Image source={MARKETPLACE_HERO_IMAGE} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} />
      <View style={styles.overlay} />
      <View style={styles.glow} />
      <View style={styles.content}>
        <View style={styles.top}>
          <View style={styles.brandRow}>
            <View style={[styles.brandDot, { backgroundColor: colors.gold }]} />
            <Text style={[typography.eyebrow, { color: colors.white }]}>{eyebrow}</Text>
          </View>
          {action ? <View style={styles.action}>{action}</View> : null}
        </View>

        <View style={styles.copy}>
          {badges ? <View style={styles.badges}>{badges}</View> : null}
          <Text style={[typography.display, { color: colors.white }]} numberOfLines={2}>
            {title}
          </Text>
          {subtitle ? (
            <Text style={[typography.body, styles.subtitle]} numberOfLines={2}>
              {subtitle}
            </Text>
          ) : null}
        </View>

        {children}
      </View>
    </View>
  );
}

export function HeroStats({ children }: { children: ReactNode }) {
  return <View style={styles.stats}>{children}</View>;
}

export function HeroStat({ value, label }: { value: string | number; label: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.stat}>
      <Text style={[typography.h2, { color: colors.white }]}>{value}</Text>
      <Text style={[typography.caption, styles.statLabel]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

export function HeroIconButton({
  icon,
  label,
  onPress,
  badgeCount,
  disabled = false,
}: {
  icon: ReactNode;
  label: string;
  onPress: () => void;
  badgeCount?: number;
  disabled?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      hitSlop={6}
      onPress={onPress}
      style={({ pressed }) => [
        styles.iconButton,
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      {icon}
      {typeof badgeCount === 'number' && badgeCount > 0 ? (
        <View style={[styles.badge, { backgroundColor: colors.danger }]}>
          <Text style={[styles.badgeText, { color: colors.white }]}>
            {badgeCount > 9 ? '9+' : badgeCount}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );
}

export function HeroPill({
  label,
  icon,
  onPress,
}: {
  label: string;
  icon?: ReactNode;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.pill, { backgroundColor: colors.gold }, pressed && styles.pressed]}
    >
      {icon}
      <Text style={[typography.button, { color: colors.primaryDark }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  hero: {
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.lg,
    paddingBottom: spacing.xl,
    gap: spacing.lg,
    overflow: 'hidden',
    borderBottomLeftRadius: radius.xl,
    borderBottomRightRadius: radius.xl,
  },
  overlay: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(4, 38, 29, 0.78)' },
  glow: {
    position: 'absolute',
    width: 240,
    height: 240,
    borderRadius: 120,
    backgroundColor: 'rgba(216, 166, 78, 0.18)',
    top: -120,
    right: -70,
  },
  content: { gap: spacing.lg },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  brandDot: { width: 7, height: 7, borderRadius: 4 },
  action: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  copy: { gap: spacing.sm },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  subtitle: { color: 'rgba(255,255,255,0.8)', maxWidth: 320 },
  stats: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.14)',
    borderRadius: radius.lg,
    paddingVertical: spacing.md,
  },
  stat: { flex: 1, alignItems: 'center', gap: 1, paddingHorizontal: spacing.xs },
  statLabel: { color: 'rgba(255,255,255,0.72)', textAlign: 'center' },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.18)',
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.xs,
  },
  badgeText: { fontSize: 10, fontWeight: '700' },
  pill: {
    minHeight: 46,
    borderRadius: radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  pressed: { opacity: 0.85 },
  disabled: { opacity: 0.45 },
});
