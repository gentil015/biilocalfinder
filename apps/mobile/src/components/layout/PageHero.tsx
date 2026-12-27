import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import { ArrowLeft } from '@/src/components/icons';
import { IconButton } from '@/src/components/ui/IconButton';
import { Text } from '@/src/components/ui/Typography';
import { useI18n } from '@/src/i18n';
import { useTheme } from '@/src/theme/ThemeProvider';
import { hit, radius, spacing, typography } from '@/src/theme/metrics';

/**
 * The top of a main screen: round buttons, a big title, and sometimes a
 * picture. Use inside `<Screen padded={false}>`.
 */
export function PageHero({
  eyebrow,
  title,
  subtitle,
  back = false,
  flush = false,
  action,
  picture,
  tall = false,
  leading,
  badges,
  children,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  back?: boolean;
  /** Without side space, for a page that has its own. */
  flush?: boolean;
  action?: ReactNode;
  /** Fills a rounded tile at the top; the round buttons float on it. */
  picture?: ReactNode;
  /** More room for the picture, for a photo of someone. */
  tall?: boolean;
  /** Beside the title, such as a face. */
  leading?: ReactNode;
  badges?: ReactNode;
  children?: ReactNode;
}) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const router = useRouter();
  const top =
    back || eyebrow || action ? (
      <View style={[styles.top, picture ? styles.floating : null]}>
        {back ? <IconButton icon={<ArrowLeft size={20} />} label={t('common.back')} onPress={() => router.back()} /> : null}
        <Text style={[typography.small, styles.fill, { color: colors.textMuted }]} numberOfLines={1}>{picture ? '' : eyebrow}</Text>
        {action}
      </View>
    ) : null;

  return (
    <View style={[styles.hero, flush && styles.flush]}>
      {picture ? (
        <View style={[styles.picture, tall && styles.tall, { backgroundColor: colors.surface }]}>
          {picture}
          {top}
        </View>
      ) : (
        top
      )}
      <View style={styles.row}>
        {leading}
        <View style={[styles.fill, styles.copy]}>
          <Text accessibilityRole="header" style={[leading ? typography.h1 : typography.display, { color: colors.text }]} numberOfLines={3}>
            {title}
          </Text>
          {subtitle ? <Text style={[typography.body, { color: colors.textMuted }]} numberOfLines={7}>{subtitle}</Text> : null}
          {badges ? <View style={styles.badges}>{badges}</View> : null}
        </View>
      </View>
      {children}
    </View>
  );
}

/** Up to three numbers, each on its own tile. */
export function HeroStats({ children }: { children: ReactNode }) {
  return <View style={styles.stats}>{children}</View>;
}

export function HeroStat({ value, label }: { value: string | number; label: string }) {
  const { colors } = useTheme();
  const words = String(value).length > 5;
  return (
    <View style={[styles.stat, { backgroundColor: colors.surface }]}>
      <Text style={[words ? typography.bodyStrong : typography.metric, { color: colors.text }]} numberOfLines={2}>{value}</Text>
      <Text style={[typography.caption, { color: colors.textMuted }]} numberOfLines={2}>{label}</Text>
    </View>
  );
}

/** A small grey label. */
export function HeroTag({ label, icon }: { label: string; icon?: ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.tag, { backgroundColor: colors.surface }]}>
      {icon}
      <Text style={[typography.caption, { color: colors.textSecondary }]} numberOfLines={1}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { paddingHorizontal: spacing.lg, paddingTop: spacing.md, gap: spacing.lg },
  flush: { paddingHorizontal: 0, paddingTop: spacing.sm },
  top: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: hit.min },
  floating: { position: 'absolute', top: spacing.md, left: spacing.md, right: spacing.md },
  picture: { height: 232, borderRadius: radius.xl, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  tall: { height: 300 },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg },
  fill: { flex: 1, minWidth: 0 },
  copy: { gap: spacing.xs },
  badges: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.xs },
  stats: { flexDirection: 'row', gap: spacing.sm },
  stat: { flex: 1, gap: 2, borderRadius: radius.lg, paddingHorizontal: spacing.md, paddingVertical: spacing.md },
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    maxWidth: '100%',
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 7,
  },
});
