import { Switch, View } from 'react-native';
import { Chip } from '@/src/components/ui/Chip';
import { FieldLabel } from '@/src/components/ui/FieldLabel';
import { Input } from '@/src/components/ui/Input';
import { Text } from '@/src/components/ui/Typography';
import { useI18n } from '@/src/i18n';
import { useTheme } from '@/src/theme/ThemeProvider';

export type AttributeValues = Record<string, unknown>;

export interface CategoryAttribute {
  id: string;
  name: string;
  description?: string | null;
  type: 'TEXT' | 'NUMBER' | 'BOOLEAN' | 'PRICE' | 'SELECT' | 'MULTI_SELECT';
  isRequired?: boolean;
  options?: string[] | null;
}

/** What the API sends, without anything this version cannot show. */
export const readAttributes = (data: unknown): CategoryAttribute[] =>
  (Array.isArray(data) ? (data as CategoryAttribute[]) : []).filter(
    (item) => typeof item?.id === 'string' && typeof item?.name === 'string' && typeof item?.type === 'string',
  );

/** The first required question without an answer. */
export const missingAnswer = (attributes: CategoryAttribute[], values: AttributeValues) =>
  attributes.find((attribute) => {
    if (!attribute.isRequired) return false;
    const value = values[attribute.id];
    if (attribute.type === 'BOOLEAN') return typeof value !== 'boolean';
    if (Array.isArray(value)) return value.length === 0;
    if (typeof value === 'string') return value.trim().length === 0;
    return value === undefined || value === null;
  });

/** The questions a trade asks about a service. */
export function AttributeFields({
  attributes,
  values,
  onChange,
}: {
  attributes: CategoryAttribute[];
  values: AttributeValues;
  onChange: (id: string, value: unknown) => void;
}) {
  const { t } = useI18n();
  const { colors, spacing, typography } = useTheme();
  const renderAttribute = (attribute: CategoryAttribute) => {
    const value = values[attribute.id];
    const requirement = attribute.isRequired ? t('common.required') : t('common.optional');
    const options = Array.isArray(attribute.options) ? attribute.options.map(String) : [];
    const caption = attribute.description ? (
      <Text style={[typography.caption, { color: colors.textMuted }]}>{attribute.description}</Text>
    ) : null;
    if (attribute.type === 'BOOLEAN') {
      return (
        <View key={attribute.id} style={{ gap: spacing.xs }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm }}>
            <View style={{ flex: 1 }}>
              <FieldLabel
                label={attribute.name}
                required={attribute.isRequired}
                optional={!attribute.isRequired}
              />
            </View>
            <Switch
              value={value === true}
              accessibilityLabel={`${attribute.name}, ${requirement}`}
              onValueChange={(next) => onChange(attribute.id, next)}
              trackColor={{ true: colors.primary, false: colors.borderStrong }}
              thumbColor={colors.white}
            />
          </View>
          {caption}
        </View>
      );
    }
    if (attribute.type === 'SELECT' || attribute.type === 'MULTI_SELECT') {
      const selected = attribute.type === 'SELECT' ? value : Array.isArray(value) ? value.map(String) : [];
      return (
        <View key={attribute.id} style={{ gap: spacing.sm }}>
          <FieldLabel
            label={attribute.name}
            required={attribute.isRequired}
            optional={!attribute.isRequired}
          />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            {attribute.type === 'MULTI_SELECT' ? (
              <Chip
                  label={t('provider.services.notSet')}
                tone="neutral"
                selected={!Array.isArray(value) || value.length === 0}
                onPress={() => onChange(attribute.id, [])}
              />
            ) : (
              <Chip
                  label={t('provider.services.notSet')}
                tone="neutral"
                selected={value === undefined || value === null || value === ''}
                onPress={() => onChange(attribute.id, undefined)}
              />
            )}
            {options.map((option) => (
              <Chip
                key={option}
                label={option}
                tone="neutral"
                selected={
                  attribute.type === 'SELECT'
                    ? selected === option
                    : (selected as string[]).includes(option)
                }
                onPress={() => {
                  if (attribute.type === 'SELECT') onChange(attribute.id, option);
                  else {
                    const current = Array.isArray(value) ? value.map(String) : [];
                    onChange(
                      attribute.id,
                      current.includes(option) ? current.filter((item) => item !== option) : [...current, option],
                    );
                  }
                }}
              />
            ))}
          </View>
          {caption}
        </View>
      );
    }
    return (
      <View key={attribute.id} style={{ gap: spacing.xs }}>
        <Input
          label={attribute.name}
          required={attribute.isRequired}
          optional={!attribute.isRequired}
          value={value === undefined || value === null ? '' : String(value)}
          onChangeText={(text) =>
            onChange(
              attribute.id,
              attribute.type === 'TEXT' ? text : text === '' ? undefined : Number(text),
            )
          }
          keyboardType={attribute.type === 'TEXT' ? 'default' : 'numeric'}
          placeholder={attribute.description ?? undefined}
        />
        {caption}
      </View>
    );
  };

  return <>{attributes.map(renderAttribute)}</>;
}
