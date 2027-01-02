import { Tabs } from 'expo-router/js-tabs';
import { Pressable, Text, View, type ColorValue } from 'react-native';
import { router } from 'expo-router';
import { Icon, type IconName } from '@/components/ui/icon';
import { Avatar } from '@/components/ui/avatar';
import { FloatingTabBar } from '@/components/ui/tab-bar';
import { Colors, Fonts, themedStyles } from '@/constants/theme';
import { usePendingCount } from '@/store/activity';
import { totalUnread, useChatStore } from '@/store/chat';
import { usePresenceStore } from '@/store/presence';
import { useSessionStore } from '@/store/session';



function icon(active: IconName, inactive: IconName) {
  function TabIcon({ color, focused, size }: { color: ColorValue; focused: boolean; size?: number }) {
    return <Icon name={focused ? active : inactive} size={size ?? 28} color={color as string} strokeWidth={focused ? 2.3 : 1.8} />;
  }
  return TabIcon;
}

/** Onglet Profil : ta photo, entourée quand l'onglet est actif. */
function ProfileTabIcon({ focused }: { focused: boolean }) {
  const profile = useSessionStore((s) => s.profile);
  return (
    <View style={[styles.avatarRing, focused && { borderColor: Colors.primary }]}>
      <Avatar user={profile} size={26} />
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

  return (
    <Tabs
      // Barre maison : pastille active à distance des bords, qui glisse entre les onglets
      tabBar={(props) => <FloatingTabBar {...props} />}
      screenOptions={{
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
          tabBarIcon: icon('chatbubbles', 'chatbubbles-outline'),
          tabBarBadge: unread ? (unread > 99 ? '99+' : unread) : undefined,
          headerRight: () => <ActivityBell />,
        }}
      />
      <Tabs.Screen
        name="friends"
        options={{
          title: 'Amis',
          tabBarIcon: icon('people', 'people-outline'),
          tabBarBadge: requests || undefined,
        }}
      />
      <Tabs.Screen
        name="communities"
        options={{
          title: 'Communautés',
          tabBarIcon: icon('tent', 'tent-outline'),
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
        }}
      />
    </Tabs>
  );
}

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
  avatarRing: { borderRadius: 16, borderWidth: 2, borderColor: 'transparent', margin: -1 },
}));
