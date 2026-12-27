import type { ReactNode } from 'react';
import { useI18n } from '@/src/i18n';
import { Search, X } from '@/src/components/icons';
import { StyleSheet, View } from 'react-native';
import { TextInput } from '@/src/components/ui/Typography';
import { useTheme } from '@/src/theme/ThemeProvider';
import { borderWidth, radius, spacing, typography } from '@/src/theme/metrics';
import { IconButton } from './IconButton';

interface SearchBarProps {
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  onSubmitEditing?: () => void;
  onClear?: () => void;
  /** Inside a grey card or a sheet: white with a line, so the field can be seen. */
  outlined?: boolean;
  /** A round button inside the bar, at its end. */
  action?: ReactNode;
}

export function SearchBar({
  value,
  onChangeText,
  placeholder,
  onSubmitEditing,
  onClear,
  outlined = false,
  action,
}: SearchBarProps) {
  const { t } = useI18n();
  const { colors } = useTheme();
  const label = placeholder ?? t('common.search');
  return (
    <View
      style={[
        styles.bar,
        { backgroundColor: outlined ? colors.background : colors.surface, borderColor: outlined ? colors.border : colors.surface },
      ]}
    >
      <View style={styles.icon}>
        <Search size={20} color={colors.textMuted} />
      </View>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={label}
        placeholderTextColor={colors.textMuted}
        accessibilityLabel={label}
        returnKeyType="search"
        onSubmitEditing={onSubmitEditing}
        style={[typography.body, { color: colors.text, flex: 1, minWidth: 0 }]}
      />
      {value.length > 0 ? (
        <IconButton
          icon={<X size={18} />}
          label={t("ui.clear-search")}
          size={32}
          variant="ghost"
          onPress={onClear ?? (() => onChangeText(''))}
        />
      ) : null}
      {action}
    </View>
  );
}

const styles = StyleSheet.create({
  icon: { flexShrink: 0 },
  bar: {
    minHeight: 56,
    borderWidth: borderWidth.thin,
    paddingLeft: spacing.lg + 2,
    paddingRight: 6,
    borderRadius: radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
});
