import { Tabs, useFocusEffect } from 'expo-router';
import { ClipboardList, Home, MessageCircle, Search, UserRound } from '@/src/components/icons';
import { useCallback, useState } from 'react';
import { DockSpace } from '@/src/components/ui/Screen';
import { useClientJobs } from '@/src/features/jobs/use-client-jobs';
import { messagingPreferences } from '@/src/features/messaging/local-preferences';
import { useConversations } from '@/src/hooks/queries';
import { TabDock, useDockSpace } from '@/src/navigation/TabDock';
import { useI18n } from '@/src/i18n';

export default function CustomerTabsLayout() {
  const { t } = useI18n();
  const dock = useDockSpace();
  const conversations = useConversations();
  const yourTurn = useClientJobs().groups.turn.length;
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
        <Tabs.Screen name="home" options={{ title: t('core.home'), tabBarIcon: ({ color, size }) => <Home size={size} color={color} /> }} />
        <Tabs.Screen name="explore" options={{ title: t('core.search'), tabBarIcon: ({ color, size }) => <Search size={size} color={color} /> }} />
        <Tabs.Screen name="requests" options={{ title: t('core.myJobs'), tabBarBadge: yourTurn > 0 ? yourTurn : undefined, tabBarIcon: ({ color, size }) => <ClipboardList size={size} color={color} /> }} />
        <Tabs.Screen
          name="messages"
          options={{
            title: t('core.messages'),
            tabBarBadge: unread > 0 ? unread : undefined,
            tabBarIcon: ({ color, size }) => <MessageCircle size={size} color={color} />,
          }}
        />
        <Tabs.Screen name="profile" options={{ title: t('core.account'), tabBarIcon: ({ color, size }) => <UserRound size={size} color={color} /> }} />
      </Tabs>
    </DockSpace.Provider>
  );
}
