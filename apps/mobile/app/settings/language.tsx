import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Check, Languages } from '@/src/components/icons';
import { AppScreenHeader } from '@/src/components/ui/AppScreenHeader';
import { Card } from '@/src/components/ui/Card';
import { Notice, type NoticeTone } from '@/src/components/ui/Notice';
import { Screen } from '@/src/components/ui/Screen';
import { Text } from '@/src/components/ui/Typography';
import { APP_LOCALES, useI18n, type AppLocale } from '@/src/i18n';
import { useTheme } from '@/src/theme/ThemeProvider';
import { radius, spacing, typography } from '@/src/theme/metrics';

const SAMPLE_DATE = new Date(2026, 0, 15);

/**
 * Language settings for signed-in users and onboarding. Rows show each
 * language in its own script, with the English name as a gloss, so someone who
 * cannot read the current language can still find theirs.
 */
export default function LanguageSettingsScreen() {
  const { locale, setLocale, t, date } = useI18n();
  const { colors, borderWidth } = useTheme();
  const [saving, setSaving] = useState<AppLocale | null>(null);
  const [notice, setNotice] = useState<{ message: string; tone: NoticeTone } | null>(null);

  async function choose(code: AppLocale) {
    if (code === locale || saving) return;
    setSaving(code);
    setNotice(null);
    const { synced } = await setLocale(code);
    setSaving(null);
    setNotice({
      message: synced ? t('language.saved') : t('language.saveError'),
      tone: synced ? 'success' : 'info',
    });
  }

  return (
    <Screen contentStyle={styles.content}>
      <AppScreenHeader
        title={t('language.title')}
        eyebrow={t('settings.title')}
        subtitle={t('language.subtitle')}
        back
      />
      <Notice message={notice?.message ?? null} tone={notice?.tone} />

      <Card style={styles.card}>
        {APP_LOCALES.map((option, index) => {
          const active = option.code === locale;
          const busy = saving === option.code;
          return (
            <Pressable
              key={option.code}
              accessibilityRole="radio"
              accessibilityState={{ checked: active, disabled: Boolean(saving) }}
              accessibilityLabel={option.nativeName}
              disabled={Boolean(saving)}
              onPress={() => void choose(option.code)}
              style={[
                styles.row,
                index > 0 && { borderTopWidth: borderWidth.hairline, borderTopColor: colors.border },
                busy && styles.busy,
              ]}
            >
              <View
                style={[
                  styles.badge,
                  { backgroundColor: active ? colors.primary : colors.surfaceAlt },
                ]}
              >
                {active ? (
                  <Check size={16} color={colors.textOnPrimary} />
                ) : (
                  <Languages size={16} color={colors.textMuted} />
                )}
              </View>
              <View style={styles.label}>
                <Text style={[typography.bodyStrong, { color: colors.text }]}>{option.nativeName}</Text>
                {option.englishName !== option.nativeName ? (
                  <Text style={[typography.caption, { color: colors.textMuted }]}>
                    {option.englishName}
                  </Text>
                ) : null}
                <Text style={[typography.caption, { color: colors.textMuted }]}>
                  {date(SAMPLE_DATE, { dateStyle: 'long' })}
                </Text>
              </View>
              {active ? (
                <Text style={[typography.caption, { color: colors.primaryDark }]}>
                  {t('language.current')}
                </Text>
              ) : null}
            </Pressable>
          );
        })}
      </Card>

      <Text style={[typography.small, { color: colors.textSecondary }]}>
        {t('language.syncNote')}
      </Text>
      <Text style={[typography.caption, { color: colors.textMuted }]}>
        {t('language.offlineNote')}
      </Text>
      <Text style={[typography.caption, { color: colors.textMuted }]}>
        {t('language.englishFallback')}
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.md },
  card: { padding: 0, overflow: 'hidden' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    minHeight: 64,
  },
  busy: { opacity: 0.6 },
  badge: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: { flex: 1, gap: 2 },
});
