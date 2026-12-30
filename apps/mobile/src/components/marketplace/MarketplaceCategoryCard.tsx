import { Image } from 'expo-image';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/src/components/ui/Typography';
import { useI18n } from '@/src/i18n';
import type { MarketplaceCategory } from '@/src/constants/marketplace';
import { useTheme } from '@/src/theme/ThemeProvider';
import { radius, spacing, typography } from '@/src/theme/metrics';

export function MarketplaceCategoryCard({
  category,
  onPress,
  selected = false,
}: {
  category: MarketplaceCategory;
  onPress: () => void;
  selected?: boolean;
}) {
  const { t, workName } = useI18n();
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${t('ui.explore-categories')}: ${workName(category.name)}`}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        { backgroundColor: colors.primaryDark },
        selected && styles.selected,
        pressed && styles.pressed,
      ]}
    >
      <Image
        source={category.image}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        cachePolicy="memory-disk"
        transition={150}
      />
      <View style={[styles.scrim, selected && styles.selectedScrim]} />
      <View style={styles.content}>
        <View style={styles.text}>
          <Text style={[typography.bodyStrong, styles.title, { color: colors.white }]} numberOfLines={1}>
            {workName(category.name)}
          </Text>
          <Text style={[typography.caption, styles.hint]} numberOfLines={1}>
            {category.hint}
          </Text>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    width: 142,
    height: 154,
    borderRadius: radius.xl,
    overflow: 'hidden',
    justifyContent: 'flex-end',
  },
  selected: { borderWidth: 2 },
  pressed: { opacity: 0.88 },
  scrim: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(6, 35, 27, 0.42)' },
  selectedScrim: { backgroundColor: 'rgba(6, 35, 27, 0.24)' },
  content: { padding: spacing.md },
  text: { gap: 2 },
  title: {},
  hint: { color: 'rgba(255,255,255,0.78)' },
});
