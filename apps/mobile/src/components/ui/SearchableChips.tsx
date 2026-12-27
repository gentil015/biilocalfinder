import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/src/components/ui/Typography';
import { Chip } from '@/src/components/ui/Chip';
import { SearchBar } from '@/src/components/ui/SearchBar';
import { useI18n } from '@/src/i18n';
import { useTheme } from '@/src/theme/ThemeProvider';
import { spacing, typography } from '@/src/theme/metrics';

export type SearchableChipOption = {
  id: string;
  label: string;
};

export function SearchableChips({
  options,
  selectedIds,
  onSelect,
  onClear,
  clearLabel,
  placeholder,
  emptyLabel,
  disabled = false,
}: {
  options: SearchableChipOption[];
  selectedIds: string[];
  onSelect: (id: string) => void;
  onClear?: () => void;
  clearLabel?: string;
  placeholder?: string;
  emptyLabel?: string;
  disabled?: boolean;
}) {
  const { t } = useI18n();
  const { colors } = useTheme();
  const [query, setQuery] = useState('');
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return options;
    return options.filter((option) => option.label.toLowerCase().includes(needle));
  }, [options, query]);

  return (
    <View style={styles.container}>
      <SearchBar outlined value={query} onChangeText={setQuery} placeholder={placeholder ?? t('common.search')} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {onClear && clearLabel ? (
          <Chip label={clearLabel} selected={selectedIds.length === 0} disabled={disabled} onPress={onClear} />
        ) : null}
        {filtered.map((option) => (
          <Chip
            key={option.id}
            label={option.label}
            selected={selectedIds.includes(option.id)}
            disabled={disabled}
            onPress={() => onSelect(option.id)}
          />
        ))}
      </ScrollView>
      {!filtered.length ? (
        <Text style={[typography.caption, { color: colors.textMuted }]}>{emptyLabel ?? t('ui.no-matches-found')}</Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: spacing.sm,
  },
  chips: {
    gap: spacing.sm,
    paddingVertical: spacing.xs,
  },
});
