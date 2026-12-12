import { useI18n } from '@/src/i18n';
import { Search, X } from '@/src/components/icons';
import { StyleSheet, View } from 'react-native';
import { TextInput } from '@/src/components/ui/Typography';
import { useTheme } from '@/src/theme/ThemeProvider';
import { radius, spacing, typography } from '@/src/theme/metrics';
import { elevation } from '@/src/theme/elevation';
import { IconButton } from './IconButton';

interface SearchBarProps {
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  onSubmitEditing?: () => void;
  onClear?: () => void;
}

export function SearchBar({
  value,
  onChangeText,
  placeholder,
  onSubmitEditing,
  onClear,
}: SearchBarProps) {
  const { t } = useI18n();
  const { colors } = useTheme();
  const label = placeholder ?? t('common.search');
  return (
    <View
      style={[
        styles.bar,
        { backgroundColor: colors.surfaceElevated, borderColor: colors.border },
        elevation.subtle,
      ]}
    >
      <Search size={20} color={colors.textMuted} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={label}
        placeholderTextColor={colors.textMuted}
        accessibilityLabel={label}
        returnKeyType="search"
        onSubmitEditing={onSubmitEditing}
        style={[typography.body, { color: colors.text, flex: 1 }]}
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
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    minHeight: 52,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
});
