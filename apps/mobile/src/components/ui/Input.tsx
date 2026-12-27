import { useState } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Text, TextInput } from '@/src/components/ui/Typography';
import { FieldLabel } from './FieldLabel';
import { useI18n } from '@/src/i18n';
import { useTheme } from '@/src/theme/ThemeProvider';
import { radius, spacing, typography } from '@/src/theme/metrics';

interface InputProps {
  label?: string;
  value: string;
  onChangeText: (value: string) => void;
  onBlur?: () => void;
  placeholder?: string;
  error?: string;
  secureTextEntry?: boolean;
  keyboardType?: 'default' | 'email-address' | 'phone-pad' | 'numeric' | 'number-pad';
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  maxLength?: number;
  textContentType?: 'oneTimeCode' | 'none';
  multiline?: boolean;
  numberOfLines?: number;
  editable?: boolean;
  hint?: string;
  containerStyle?: StyleProp<ViewStyle>;
  required?: boolean;
  optional?: boolean;
}

export function Input({
  label,
  value,
  onChangeText,
  onBlur,
  placeholder,
  error,
  secureTextEntry,
  keyboardType = 'default',
  autoCapitalize = 'sentences',
  maxLength,
  textContentType,
  multiline,
  numberOfLines,
  editable = true,
  hint,
  containerStyle,
  required,
  optional,
}: InputProps) {
  const { colors } = useTheme();
  const { t } = useI18n();
  const [focused, setFocused] = useState(false);
  const requirement = required ? t('common.required') : optional ? t('common.optional') : null;
  const inputAccessibilityLabel = label
    ? requirement
      ? `${label}, ${requirement}`
      : label
    : placeholder;
  return (
    <View style={[styles.wrapper, containerStyle]}>
      {label ? <FieldLabel label={label} required={required} optional={optional} /> : null}
      <TextInput
        accessible
        accessibilityLabel={inputAccessibilityLabel}
        accessibilityHint={error ? t('common.errorHint', { message: error }) : hint}
        accessibilityState={{ disabled: !editable }}
        autoCapitalize={autoCapitalize}
        editable={editable}
        keyboardType={keyboardType}
        maxLength={maxLength}
        multiline={multiline}
        numberOfLines={numberOfLines}
        onFocus={() => setFocused(true)}
        onBlur={() => {
          setFocused(false);
          onBlur?.();
        }}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={colors.textMuted}
        secureTextEntry={secureTextEntry}
        textContentType={textContentType}
        style={[
          styles.input,
          multiline && styles.multiline,
          typography.body,
          {
            backgroundColor: colors.background,
            borderColor: error ? colors.danger : focused ? colors.primary : colors.border,
            color: colors.text,
          },
        ]}
        value={value}
      />
      {hint && !error ? <Text style={[typography.caption, { color: colors.textMuted }]}>{hint}</Text> : null}
      {error ? <Text style={[typography.caption, { color: colors.danger }]}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: { gap: spacing.sm },
  input: {
    minHeight: 56,
    borderRadius: radius.md,
    borderWidth: 1.5,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  multiline: { minHeight: 116, textAlignVertical: 'top' },
});
