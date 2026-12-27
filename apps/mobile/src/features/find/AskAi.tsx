import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Keyboard, ScrollView, StyleSheet, View } from 'react-native';
import { Sparkles } from '@/src/components/icons';
import { Chip } from '@/src/components/ui/Chip';
import { IconButton } from '@/src/components/ui/IconButton';
import { SearchBar } from '@/src/components/ui/SearchBar';
import { Text } from '@/src/components/ui/Typography';
import { FIND_EXAMPLES } from '@/src/features/find/examples';
import { useI18n } from '@/src/i18n';
import { useTheme } from '@/src/theme/ThemeProvider';
import { hit, spacing, typography } from '@/src/theme/metrics';

/** From this many words on, people are describing a job, not naming a service. */
const SENTENCE_WORDS = 5;

function useFind() {
  const router = useRouter();
  return (sentence: string) => {
    Keyboard.dismiss();
    const need = sentence.trim();
    router.push(need ? { pathname: '/find', params: { q: need } } : '/find');
  };
}

/**
 * One box for both ways to look: a few words go to the plain search, a whole
 * sentence or the round button goes to the AI.
 */
export function AskBar() {
  const { t } = useI18n();
  const { colors } = useTheme();
  const router = useRouter();
  const find = useFind();
  const [text, setText] = useState('');

  const submit = () => {
    const words = text.trim();
    if (words.split(/\s+/).length >= SENTENCE_WORDS) find(words);
    else router.push({ pathname: '/explore', params: words ? { q: words } : {} });
  };

  return (
    <SearchBar
      value={text}
      onChangeText={setText}
      placeholder={t('core.searchPlaceholder')}
      onSubmitEditing={submit}
      action={
        <IconButton
          icon={<Sparkles size={19} color={colors.textOnPrimary} />}
          label={t('find.title')}
          variant="primary"
          size={hit.min}
          onPress={() => find(text)}
        />
      }
    />
  );
}

/** Ready sentences for the AI, and what people should know before they write to it. */
export function AskExamples() {
  const { t } = useI18n();
  const { colors } = useTheme();
  const find = useFind();
  return (
    <View style={styles.root}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.examples}>
        {FIND_EXAMPLES.map((key) => (
          <Chip key={key} label={t(key)} icon={<Sparkles size={15} color={colors.textMuted} />} onPress={() => find(t(key))} />
        ))}
      </ScrollView>
      <Text style={[typography.caption, styles.note, { color: colors.textMuted }]}>{t('core.askAiNote')}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.sm },
  examples: { gap: spacing.sm, paddingHorizontal: spacing.lg },
  note: { paddingHorizontal: spacing.lg },
});
