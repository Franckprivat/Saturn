import { Tabs } from 'expo-router/js-tabs';
import { Pressable, StyleSheet, Text, View, type ColorValue } from 'react-native';
import { router } from 'expo-router';
import { Icon, type IconName } from '@/components/icon';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Avatar } from '@/components/avatar';
import { HapticTab } from '@/components/haptic-tab';
import { Colors, Fonts, themedStyles } from '@/constants/theme';
import { usePendingCount } from '@/store/activity';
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

/** Cloche de l'onglet Discussions : ouvre l'activité, avec le nombre de choses à traiter. */
function ActivityBell() {
  const pending = usePendingCount();
  return (
    <Pressable
      onPress={() => router.push('/activity')}
      hitSlop={8}
      style={({ pressed }) => [styles.bell, pressed && { opacity: 0.6 }]}
      accessibilityRole="button"
      accessibilityLabel={pending ? `Activité, ${pending} à traiter` : 'Activité'}
    >
      <Icon name="notifications-outline" size={24} color={Colors.text} />
      {pending > 0 && (
        <View style={styles.bellBadge}>
          <Text style={styles.bellBadgeText}>{pending > 9 ? '9+' : pending}</Text>
        </View>
      )}
    </Pressable>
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
          headerRight: () => <ActivityBell />,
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

const styles = themedStyles(() => ({
  bell: { marginRight: 16, padding: 4 },
  bellBadge: {
    position: 'absolute',
    top: 0,
    right: 0,
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    paddingHorizontal: 4,
    backgroundColor: Colors.primary,
    borderWidth: 2,
    borderColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellBadgeText: { color: '#fff', fontSize: 9, fontFamily: Fonts.bold },
  avatarRing: { borderRadius: 16, borderWidth: 2, borderColor: 'transparent', padding: 1 },
}));
