import { useRouter } from 'expo-router';
import { useRef, useState, type ComponentRef } from 'react';
import { Keyboard, Pressable, StyleSheet, View } from 'react-native';
import { ArrowRight, Search, Sparkles } from '@/src/components/icons';
import { Button } from '@/src/components/ui/Button';
import { SearchBar } from '@/src/components/ui/SearchBar';
import { Text, TextInput } from '@/src/components/ui/Typography';
import { FIND_EXAMPLES } from '@/src/features/find/examples';
import { useI18n } from '@/src/i18n';
import { useTheme } from '@/src/theme/ThemeProvider';
import { hit, radius, spacing, typography } from '@/src/theme/metrics';

/** From this many words on, people are describing a job, not naming a service. */
const SENTENCE_WORDS = 5;

/**
 * The first thing on the client home, on its dark green band: say it in your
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
      <Pressable
        accessibilityRole="tab"
        accessibilityLabel={label}
        accessibilityState={{ selected: active }}
        onPress={() => setMode(value)}
        style={[styles.tab, active && { backgroundColor: colors.surface }]}
      >
        <Icon size={18} color={active ? colors.primaryDark : value === 'ai' ? '#F2C45A' : '#FFFFFF'} />
        <Text style={[typography.bodyStrong, { color: active ? colors.text : '#FFFFFF' }]}>{label}</Text>
      </Pressable>
    );
  };

  return (
    <View>
      <View accessibilityRole="tablist" style={styles.tabs}>
        {tab('ai', t('core.askAi'), Sparkles)}
        {tab('search', t('core.search'), Search)}
      </View>
      <View style={[styles.panel, mode === 'ai' && styles.firstTab, { backgroundColor: colors.surface }]}>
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
              style={[styles.input, { color: colors.text, borderColor: colors.border, backgroundColor: colors.surfaceAlt }]}
            />
            <Button
              label={t('find.title')}
              icon={<ArrowRight size={18} color={colors.white} />}
              onPress={() => find(text)}
              fullWidth
            />
          </>
        ) : (
          <>
            <SearchBar value={query} onChangeText={setQuery} placeholder={t('core.searchPlaceholder')} onSubmitEditing={search} />
            <Button label={t('core.search')} onPress={search} fullWidth />
          </>
        )}
      </View>
      {mode === 'ai' ? (
        <View style={styles.examples}>
          {FIND_EXAMPLES.map((key) => (
            <Pressable
              key={key}
              accessibilityRole="button"
              accessibilityLabel={t(key)}
              onPress={() => find(t(key))}
              style={({ pressed }) => [styles.example, pressed && styles.pressed]}
            >
              <Text style={[typography.small, styles.onDark]}>{t(key)}</Text>
            </Pressable>
          ))}
          <Text style={[typography.caption, styles.note]}>{t('core.askAiNote')}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  tabs: { flexDirection: 'row' },
  tab: {
    minHeight: hit.min,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
  },
  panel: { padding: spacing.lg, gap: spacing.md, borderRadius: radius.lg },
  firstTab: { borderTopLeftRadius: 0 },
  input: { minHeight: 80, borderWidth: 1, borderRadius: radius.md, padding: spacing.md, fontSize: 16, lineHeight: 22, textAlignVertical: 'top' },
  examples: { gap: spacing.sm, marginTop: spacing.md, alignItems: 'flex-start' },
  example: {
    minHeight: hit.min,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
    borderRadius: radius.md,
  },
  onDark: { color: '#FFFFFF', fontWeight: '600' },
  note: { color: 'rgba(255,255,255,0.85)' },
  pressed: { opacity: 0.7 },
});
