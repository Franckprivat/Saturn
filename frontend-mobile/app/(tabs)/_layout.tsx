import { Tabs } from 'expo-router/js-tabs';
import { StyleSheet, View, type ColorValue } from 'react-native';
import { Icon, type IconName } from '@/components/icon';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Avatar } from '@/components/avatar';
import { HapticTab } from '@/components/haptic-tab';
import { Colors, Fonts } from '@/constants/theme';
import { totalUnread, useChatStore } from '@/store/chat';
import { usePresenceStore } from '@/store/presence';
import { useSessionStore } from '@/store/session';



function icon(active: IconName, inactive: IconName) {
  function TabIcon({ color, focused }: { color: ColorValue; focused: boolean }) {
    return <Icon name={focused ? active : inactive} size={24} color={color as string} strokeWidth={focused ? 2.4 : 1.8} />;
  }
  return TabIcon;
}

/** Onglet Profil : ta photo, entourée quand l'onglet est actif. */
function ProfileTabIcon({ focused }: { focused: boolean }) {
  const profile = useSessionStore((s) => s.profile);
  return (
    <View style={[styles.avatarRing, focused && { borderColor: Colors.primary }]}>
      <Avatar user={profile} size={24} />
    </View>
  );
}

export default function TabLayout() {
  const unread = useChatStore((s) => totalUnread(s.unread));
  const requests = usePresenceStore((s) => s.friendRequests);
  const insets = useSafeAreaInsets();

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: Colors.primary,
        tabBarInactiveTintColor: Colors.faint,
        // Barre flottante arrondie, posée au-dessus du bas de l'écran
        tabBarStyle: {
          backgroundColor: Colors.surface,
          marginHorizontal: 12,
          marginBottom: Math.max(insets.bottom, 12),
          height: 64,
          paddingTop: 6,
          paddingBottom: 6,
          borderRadius: 32,
          borderTopWidth: 0,
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: Colors.border2,
          shadowColor: '#3C3428',
          shadowOpacity: 0.1,
          shadowRadius: 16,
          shadowOffset: { width: 0, height: 4 },
          elevation: 6,
        },
        tabBarLabelStyle: { fontSize: 10, fontFamily: Fonts.semibold },
        tabBarItemStyle: tabItem,
        tabBarActiveBackgroundColor: Colors.primarySoft,
        tabBarButton: HapticTab,
        tabBarBadgeStyle: { backgroundColor: Colors.primary, fontSize: 11, fontFamily: Fonts.regular },
        headerStyle: { backgroundColor: Colors.surface },
        headerShadowVisible: false,
        headerTitleStyle: { color: Colors.text, fontFamily: Fonts.headingBold, fontSize: 22 },
        headerTitleAlign: 'left',
        sceneStyle: { backgroundColor: Colors.bg },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Discussions',
          tabBarItemStyle: [tabItem, { flex: 1.2 }],
          tabBarIcon: icon('chatbubbles', 'chatbubbles-outline'),
          tabBarBadge: unread ? (unread > 99 ? '99+' : unread) : undefined,
        }}
      />
      <Tabs.Screen
        name="friends"
        options={{
          title: 'Amis',
          tabBarItemStyle: [tabItem, { flex: 0.9 }],
          tabBarIcon: icon('people', 'people-outline'),
          tabBarBadge: requests || undefined,
        }}
      />
      <Tabs.Screen
        name="communities"
        options={{
          title: 'Communautés',
          tabBarIcon: icon('planet', 'planet-outline'),
          // Largeurs d'onglet selon la longueur du libellé, pour qu'aucun ne soit coupé
          tabBarItemStyle: [tabItem, { flex: 1.3 }],
        }}
      />
      <Tabs.Screen
        name="calls"
        options={{ title: 'Appels', tabBarIcon: icon('call', 'call-outline') }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profil',
          headerShown: false,
          tabBarIcon: ProfileTabIcon,
          tabBarItemStyle: [tabItem, { flex: 0.9 }],
        }}
      />
    </Tabs>
  );
}

const tabItem = { borderRadius: 26, overflow: 'hidden' as const };

const styles = StyleSheet.create({
  avatarRing: { borderRadius: 16, borderWidth: 2, borderColor: 'transparent', padding: 1 },
});
