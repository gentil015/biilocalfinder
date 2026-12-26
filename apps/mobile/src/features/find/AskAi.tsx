import { useRouter } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { Keyboard, ScrollView, StyleSheet, View } from 'react-native';
import { Search, Sparkles } from '@/src/components/icons';
import { Button } from '@/src/components/ui/Button';
import { Chip } from '@/src/components/ui/Chip';
import { Press } from '@/src/components/ui/Press';
import { SearchBar } from '@/src/components/ui/SearchBar';
import { Text, TextInput } from '@/src/components/ui/Typography';
import { FIND_EXAMPLES } from '@/src/features/find/examples';
import { useI18n } from '@/src/i18n';
import { useTheme } from '@/src/theme/ThemeProvider';
import { elevation } from '@/src/theme/elevation';
import { hit, radius, spacing, typography } from '@/src/theme/metrics';

/** From this many words on, people are describing a job, not naming a service. */
const SENTENCE_WORDS = 5;

/**
 * The first thing on the client home, standing on the hills: say it in your
 * own words and the AI looks for providers, or switch to the plain search.
 */
export function AskAi() {
  const { t } = useI18n();
  const { colors } = useTheme();
  const router = useRouter();
  const [mode, setMode] = useState<'ai' | 'search'>('ai');
  const [text, setText] = useState('');
  const box = useRef<ComponentRef<typeof TextInput>>(null);
  const [query, setQuery] = useState('');

  const find = (sentence: string) => {
    const need = sentence.trim();
    if (!need) return box.current?.focus();
    Keyboard.dismiss();
    router.push({ pathname: '/find', params: { q: need } });
  };
  const search = () => {
    const words = query.trim();
    if (words.split(/\s+/).length >= SENTENCE_WORDS) find(words);
    else router.push({ pathname: '/explore', params: words ? { q: words } : {} });
  };

  const tab = (value: 'ai' | 'search', label: string, Icon: typeof Search) => {
    const active = mode === value;
    return (
      <Press
        accessibilityRole="tab"
        accessibilityLabel={label}
        accessibilityState={{ selected: active }}
        onPress={() => setMode(value)}
        style={[styles.tab, active && { backgroundColor: colors.night }]}
      >
        <Icon size={18} color={active ? colors.gold : colors.textSecondary} />
        <Text style={[typography.bodyStrong, { color: active ? colors.white : colors.textSecondary }]}>{label}</Text>
      </Press>
    );
  };

  return (
    <View style={styles.root}>
      <View style={[styles.panel, elevation.raised, { backgroundColor: colors.surface }]}>
        <View accessibilityRole="tablist" style={[styles.tabs, { backgroundColor: colors.surfaceMuted }]}>
          {tab('ai', t('core.askAi'), Sparkles)}
          {tab('search', t('core.search'), Search)}
        </View>
        {mode === 'ai' ? (
          <>
            <Text style={[typography.h3, { color: colors.text }]}>{t('core.askAiTitle')}</Text>
            <TextInput
              ref={box}
              accessibilityLabel={t('find.describe')}
              placeholder={t(FIND_EXAMPLES[0])}
              placeholderTextColor={colors.textMuted}
              value={text}
              onChangeText={setText}
              multiline
              maxLength={500}
              style={[styles.input, { color: colors.text, backgroundColor: colors.surfaceAlt }]}
            />
            <Button label={t('find.title')} icon={<Sparkles size={18} color={colors.gold} />} onPress={() => find(text)} fullWidth />
          </>
        ) : (
          <>
            <SearchBar filled value={query} onChangeText={setQuery} placeholder={t('core.searchPlaceholder')} onSubmitEditing={search} />
            <Button label={t('core.search')} onPress={search} fullWidth />
          </>
        )}
      </View>
      {mode === 'ai' ? (
        <>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.examples}>
            {FIND_EXAMPLES.map((key) => (
              <Chip key={key} label={t(key)} onPress={() => find(t(key))} />
            ))}
          </ScrollView>
          <Text style={[typography.caption, styles.note, { color: colors.textMuted }]}>{t('core.askAiNote')}</Text>
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.md },
  tabs: { flexDirection: 'row', borderRadius: radius.pill, padding: spacing.xs, gap: spacing.xs },
  tab: {
    flex: 1,
    minHeight: hit.min,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    borderRadius: radius.pill,
  },
  panel: { marginHorizontal: spacing.lg, padding: spacing.lg, gap: spacing.md, borderRadius: radius.xl },
  input: { minHeight: 88, borderRadius: radius.lg, padding: spacing.lg, fontSize: 17, lineHeight: 24, textAlignVertical: 'top' },
  examples: { gap: spacing.sm, paddingHorizontal: spacing.lg },
  note: { paddingHorizontal: spacing.lg + 4 },
});
