import { Tabs, useFocusEffect } from 'expo-router';
import { ClipboardList, Home, MessageCircle, UserRound, Wrench } from '@/src/components/icons';
import { useCallback, useState } from 'react';
import { DockSpace } from '@/src/components/ui/Screen';
import { messagingPreferences } from '@/src/features/messaging/local-preferences';
import { useConversations } from '@/src/hooks/queries';
import { TabDock, useDockSpace } from '@/src/navigation/TabDock';
import { useI18n } from '@/src/i18n';

export default function ProviderTabsLayout() {
  const { t } = useI18n();
  const dock = useDockSpace();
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
    <DockSpace.Provider value={dock}>
      <Tabs screenOptions={{ headerShown: false }} tabBar={(props) => <TabDock {...props} />}>
        <Tabs.Screen name="index" options={{ title: t('core.home'), tabBarIcon: ({ color, size }) => <Home size={size} color={color} /> }} />
        <Tabs.Screen name="requests" options={{ title: t('core.requests'), tabBarIcon: ({ color, size }) => <ClipboardList size={size} color={color} /> }} />
        <Tabs.Screen
          name="messages"
          options={{
            title: t('core.messages'),
            tabBarBadge: unread > 0 ? unread : undefined,
            tabBarIcon: ({ color, size }) => <MessageCircle size={size} color={color} />,
          }}
        />
        <Tabs.Screen name="services" options={{ title: t('tabs.services'), tabBarIcon: ({ color, size }) => <Wrench size={size} color={color} /> }} />
        <Tabs.Screen name="profile" options={{ title: t('core.account'), tabBarIcon: ({ color, size }) => <UserRound size={size} color={color} /> }} />
      </Tabs>
    </DockSpace.Provider>
  );
}
