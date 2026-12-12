import { Tabs, useFocusEffect } from 'expo-router';
import { CalendarCheck, Compass, Home, MessageCircle, Sparkles, UserRound } from '@/src/components/icons';
import { useCallback, useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { messagingPreferences } from '@/src/features/messaging/local-preferences';
import { useConversations } from '@/src/hooks/queries';
import { getTabScreenOptions } from '@/src/navigation/tabBarOptions';
import { useI18n } from '@/src/i18n';
import { useTheme } from '@/src/theme/ThemeProvider';

export default function CustomerTabsLayout() {
  const { colors } = useTheme();
  const { t } = useI18n();
  const { bottom } = useSafeAreaInsets();
  const conversations = useConversations();
  const [hidden, setHidden] = useState<string[]>([]);
  useFocusEffect(
    useCallback(() => {
      void messagingPreferences.snapshot().then((preferences) => setHidden(preferences.hidden));
    }, []),
  );
  const unread =
    conversations.data?.filter((item) => !hidden.includes(item.id)).reduce((total, item) => total + (item.unreadCount ?? 0), 0) ?? 0;

  return (
    <Tabs screenOptions={getTabScreenOptions(colors, bottom)}>
      <Tabs.Screen name="home" options={{ title: t('tabs.home'), tabBarIcon: ({ color, size }) => <Home size={size} color={color} /> }} />
      <Tabs.Screen name="explore" options={{ title: t('tabs.explore'), tabBarIcon: ({ color, size }) => <Compass size={size} color={color} /> }} />
      <Tabs.Screen name="assistant" options={{ title: 'AI', tabBarIcon: ({ color, size }) => <Sparkles size={size} color={color} /> }} />
      <Tabs.Screen name="requests" options={{ title: t('tabs.bookings'), tabBarIcon: ({ color, size }) => <CalendarCheck size={size} color={color} /> }} />
      <Tabs.Screen
        name="messages"
        options={{
          title: t('tabs.messages'),
          tabBarBadge: unread > 0 ? unread : undefined,
          tabBarBadgeStyle: { backgroundColor: colors.danger, color: colors.white },
          tabBarIcon: ({ color, size }) => <MessageCircle size={size} color={color} />,
        }}
      />
      <Tabs.Screen name="profile" options={{ title: t('tabs.profile'), tabBarIcon: ({ color, size }) => <UserRound size={size} color={color} /> }} />
    </Tabs>
  );
}
