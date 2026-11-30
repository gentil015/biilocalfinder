import { StyleSheet, View } from 'react-native';
import { Text } from '@/src/components/ui/Typography';
import { useI18n } from '@/src/i18n';
import { useTheme } from '@/src/theme/ThemeProvider';
import { radius, spacing, typography } from '@/src/theme/metrics';

interface FieldLabelProps {
  label: string;
  required?: boolean;
  optional?: boolean;
}

export function FieldLabel({ label, required = false, optional = false }: FieldLabelProps) {
  const { t } = useI18n();
  const { colors } = useTheme();
  const requirement = required ? t('common.required') : optional ? t('common.optional') : null;
  const accessibilityLabel = requirement ? `${label}, ${requirement}` : label;

  return (
    <View style={styles.row}>
      <Text
        accessible
        accessibilityLabel={accessibilityLabel}
        style={[typography.bodyStrong, { color: colors.text }]}
      >
        {label}
      </Text>
      {requirement ? (
        <View
          accessible
          accessibilityLabel={requirement}
          style={[styles.badge, { backgroundColor: required ? colors.warningSoft : colors.surfaceAlt }]}
        >
          <Text style={[typography.caption, { color: required ? colors.warning : colors.textMuted }]}>
            {requirement}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  badge: { paddingHorizontal: spacing.sm, paddingVertical: 2, borderRadius: radius.pill },
});
