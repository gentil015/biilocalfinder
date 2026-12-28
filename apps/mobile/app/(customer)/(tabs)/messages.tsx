import { StyleSheet, View } from 'react-native';
import MessagesScreen from '@/app/messages';
import { MessageCircle } from '@/src/components/icons';
import { GuestPrompt } from '@/src/components/domain/GuestPrompt';
import { PageHero } from '@/src/components/layout/PageHero';
import { Screen } from '@/src/components/ui/Screen';
import { useI18n } from '@/src/i18n';
import { useAuthStore } from '@/src/stores/auth.store';
import { useTheme } from '@/src/theme/ThemeProvider';
import { spacing } from '@/src/theme/metrics';

export default function MessagesTab() {
  const { t } = useI18n();
  const { colors } = useTheme();
  if (useAuthStore((state) => state.status) !== 'anonymous') return <MessagesScreen />;
  return (
    <Screen padded={false}>
      <PageHero title={t('core.messages')} />
      <View style={styles.body}>
        <GuestPrompt icon={<MessageCircle size={32} color={colors.text} />} title={t('core.guestMessages')} body={t('core.guestMessagesBody')} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({ body: { padding: spacing.lg } });
