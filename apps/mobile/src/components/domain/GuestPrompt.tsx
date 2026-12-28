import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '@/src/components/ui/Button';
import { Text } from '@/src/components/ui/Typography';
import { useI18n } from '@/src/i18n';
import { useTheme } from '@/src/theme/ThemeProvider';
import { radius, spacing, typography } from '@/src/theme/metrics';

/** What a page is for, and the way in, for people without an account. */
export function GuestPrompt({ icon, title, body, redirect }: { icon: ReactNode; title: string; body: string; redirect?: string }) {
  const { t } = useI18n();
  const { colors } = useTheme();
  const router = useRouter();
  const params = redirect ? { redirect } : {};
  return (
    <View style={[styles.card, { backgroundColor: colors.surface }]}>
      <View style={[styles.icon, { backgroundColor: colors.background }]}>{icon}</View>
      <View style={styles.words}>
        <Text style={[typography.h2, styles.center, { color: colors.text }]}>{title}</Text>
        <Text style={[typography.body, styles.center, { color: colors.textSecondary }]}>{body}</Text>
      </View>
      <Button label={t('core.freeAccount')} onPress={() => router.push({ pathname: '/register', params })} fullWidth />
      <Button label={t('ui.sign-in')} variant="secondary" onPress={() => router.push({ pathname: '/login', params })} fullWidth />
    </View>
  );
}

const styles = StyleSheet.create({
  card: { alignItems: 'center', gap: spacing.md, padding: spacing.xl, borderRadius: radius.xl },
  icon: { width: 76, height: 76, borderRadius: 38, alignItems: 'center', justifyContent: 'center' },
  words: { gap: spacing.xs, marginBottom: spacing.sm },
  center: { textAlign: 'center' },
});
