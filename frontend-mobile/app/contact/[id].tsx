import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ActivityIndicator, Alert, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';

import { Avatar } from '@/components/avatar';
import { EmptyState } from '@/components/ui';
import { Colors, Radius } from '@/constants/theme';
import { api } from '@/lib/api';
import { authClient } from '@/lib/auth-client';
import { colorLabel, makeConvTheme, wallpaperLabel } from '@/lib/conv-theme';
import { displayName, formatLastSeen, otherParticipant } from '@/lib/format';
import type { ChatMessage, ChatUser, Conversation } from '@/lib/types';
import { loadConversations } from '@/hooks/use-realtime';
import { useChatStore } from '@/store/chat';
import { useAlias, useConvPrefs } from '@/store/conv-prefs';
import { usePresenceStore } from '@/store/presence';

type IconName = keyof typeof Ionicons.glyphMap;

interface PublicProfile {
  bio?: string | null;
  lastSeenAt?: string | null;
  socialLinks?: Record<string, string> | null;
}

const SOCIAL_LABELS: Record<string, string> = {
  github: 'GitHub', twitter: 'X / Twitter', instagram: 'Instagram',
  linkedin: 'LinkedIn', website: 'Site web', youtube: 'YouTube',
};

/**
 * Fiche d'un contact (ouverte en touchant son nom dans la discussion), sur le
 * modèle de la fiche contact des messageries mobiles et du panneau
 * « Infos du contact » du site. `id` est l'id de la conversation privée.
 */
export default function ContactScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: session } = authClient.useSession();
  const myId = session?.user?.id;

  const storeConv = useChatStore((s) => s.conversations.find((c) => c.id === id));
  const conversations = useChatStore((s) => s.conversations);
  const [fetchedConv, setFetchedConv] = useState<Conversation | null>(null);
  const conv = storeConv ?? fetchedConv;
  const contact = conv?.type === 'DM' ? otherParticipant(conv, myId) : undefined;

  const alias = useAlias(contact?.id);
  const prefs = useConvPrefs(id);
  const theme = useMemo(() => makeConvTheme(prefs.bubble), [prefs.bubble]);
  const online = usePresenceStore((s) => (contact ? !!s.online[contact.id] : false));
  const lastSeen = usePresenceStore((s) => (contact ? s.lastSeen[contact.id] : undefined));

  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [pinnedCount, setPinnedCount] = useState<number | null>(null);
  const [isFriend, setIsFriend] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (storeConv) return;
    api<Conversation>(`/conversations/${id}`).then(setFetchedConv).catch(() => {});
  }, [id, storeConv]);

  useEffect(() => {
    if (!contact?.id) return;
    api<PublicProfile>(`/users/${contact.id}`).then(setProfile).catch(() => setProfile(null));
    api<ChatUser[]>('/friends')
      .then((list) => setIsFriend(list.some((u) => u.id === contact.id)))
      .catch(() => {});
  }, [contact?.id]);

  useEffect(() => {
    api<{ message: ChatMessage }[]>(`/conversations/${id}/messages/pinned`)
      .then((list) => setPinnedCount(list.length))
      .catch(() => setPinnedCount(null));
  }, [id]);

  // Groupes où se trouvent les deux personnes
  const commonGroups = useMemo(
    () =>
      contact
        ? conversations.filter(
            (c) => c.type === 'GROUP' && c.participants.some((p) => p.user.id === contact.id),
          )
        : [],
    [conversations, contact],
  );

  if (!conv) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={Colors.primary} />
      </View>
    );
  }
  if (!contact) {
    return <EmptyState icon="person-outline" title="Contact introuvable" text="Cette discussion n'est pas une discussion privée." />;
  }

  const name = alias || displayName(contact);
  const firstName = name.split(' ')[0];
  const status = online ? 'En ligne' : formatLastSeen(lastSeen ?? profile?.lastSeenAt ?? contact.lastSeenAt) || 'Hors ligne';
  const socials = Object.entries(profile?.socialLinks ?? {}).filter(([, url]) => url?.trim());
  const editHref = { pathname: '/contact/edit', params: { id } } as const;

  const leaveTo = () => {
    router.dismissAll();
    router.replace('/friends');
  };

  const confirmUnfriend = () =>
    Alert.alert(`Retirer ${name} de tes amis ?`, 'Vous pourrez encore voir vos anciens messages.', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Retirer',
        style: 'destructive',
        onPress: async () => {
          setBusy(true);
          try {
            await api(`/friends/${contact.id}`, { method: 'DELETE' });
            setIsFriend(false);
            await loadConversations().catch(() => {});
          } catch (e) {
            Alert.alert('Suppression impossible', (e as Error).message);
          } finally {
            setBusy(false);
          }
        },
      },
    ]);

  const confirmBlock = () =>
    Alert.alert(`Bloquer ${name} ?`, 'Vous ne pourrez plus vous écrire. Tu pourras le débloquer depuis tes amis.', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Bloquer',
        style: 'destructive',
        onPress: async () => {
          setBusy(true);
          try {
            await api(`/friends/block/${contact.id}`, { method: 'POST' });
            await loadConversations().catch(() => {});
            leaveTo();
          } catch (e) {
            Alert.alert('Blocage impossible', (e as Error).message);
          } finally {
            setBusy(false);
          }
        },
      },
    ]);

  return (
    <>
      <Stack.Screen
        options={{
          title: '',
          headerTintColor: theme.accent,
          headerStyle: { backgroundColor: Colors.bg },
          headerRight: () => (
            <Pressable onPress={() => router.push(editHref)} hitSlop={8} accessibilityRole="button">
              <Text style={[styles.headerAction, { color: theme.accent }]}>Modifier</Text>
            </Pressable>
          ),
        }}
      />
      <ScrollView contentContainerStyle={styles.page}>
        {/* Identité */}
        <View style={styles.identity}>
          <Avatar user={contact} size={104} />
          <Text style={styles.name} numberOfLines={2}>
            {name}
          </Text>
          {!!alias && <Text style={styles.handle}>@{displayName(contact)}</Text>}
          <Text style={[styles.status, online && { color: Colors.online }]}>{status}</Text>
        </View>

        {/* Raccourcis */}
        <View style={styles.actions}>
          <ActionButton icon="chatbubble-outline" label="Message" color={theme.accent} onPress={() => router.back()} />
          <ActionButton
            icon="search-outline"
            label="Rechercher"
            color={theme.accent}
            onPress={() => router.push({ pathname: '/contact/messages', params: { id, mode: 'search' } })}
          />
          <ActionButton
            icon="color-palette-outline"
            label="Thème"
            color={theme.accent}
            onPress={() => router.push(editHref)}
          />
        </View>

        {/* Bio */}
        {(profile?.bio || socials.length > 0) && (
          <Card>
            <View style={styles.bio}>
              {!!profile?.bio && <Text style={styles.bioText}>{profile.bio}</Text>}
              {socials.length > 0 && (
                <View style={styles.socials}>
                  {socials.map(([key, url]) => (
                    <Pressable
                      key={key}
                      onPress={() => Linking.openURL(url).catch(() => {})}
                      style={({ pressed }) => [styles.social, { borderColor: theme.soft }, pressed && { opacity: 0.7 }]}
                    >
                      <Text style={[styles.socialText, { color: theme.accent }]}>{SOCIAL_LABELS[key] || key}</Text>
                    </Pressable>
                  ))}
                </View>
              )}
            </View>
          </Card>
        )}

        <Card>
          <Row
            icon="pin-outline"
            label="Messages épinglés"
            value={pinnedCount != null ? String(pinnedCount) : undefined}
            onPress={() => router.push({ pathname: '/contact/messages', params: { id, mode: 'pinned' } })}
            last
          />
        </Card>

        <Card>
          <Row
            icon="color-palette-outline"
            label="Couleur de la discussion"
            value={colorLabel(prefs.bubble)}
            swatch={theme.bubbleImage}
            onPress={() => router.push(editHref)}
          />
          <Row
            icon="image-outline"
            label="Fond de la discussion"
            value={wallpaperLabel(prefs.wallpaper)}
            onPress={() => router.push(editHref)}
          />
          <Row
            icon="pricetag-outline"
            label="Surnom"
            value={alias || 'Aucun'}
            onPress={() => router.push(editHref)}
            last
          />
        </Card>

        {/* Groupes en commun */}
        <View style={{ gap: 8 }}>
          <Text style={styles.sectionTitle}>
            {commonGroups.length === 0
              ? 'Aucun groupe en commun'
              : commonGroups.length === 1
                ? '1 groupe en commun'
                : `${commonGroups.length} groupes en commun`}
          </Text>
          <Card>
            <GroupRow
              leading={
                <View style={[styles.groupIcon, { backgroundColor: Colors.hover }]}>
                  <Ionicons name="add" size={26} color={Colors.text} />
                </View>
              }
              title={`Créer un groupe avec ${firstName}`}
              onPress={() => router.push({ pathname: '/new-group', params: { with: contact.id } })}
              last={commonGroups.length === 0}
            />
            {commonGroups.map((g, i) => (
              <GroupRow
                key={g.id}
                leading={<Avatar name={g.name || 'Groupe'} image={g.image} size={44} />}
                title={g.name || 'Groupe'}
                subtitle={g.participants
                  .filter((p) => p.user.id !== myId)
                  .map((p) => displayName(p.user))
                  .join(', ')}
                onPress={() => router.push({ pathname: '/chat/[id]', params: { id: g.id } })}
                chevron
                last={i === commonGroups.length - 1}
              />
            ))}
          </Card>
        </View>

        {/* Actions sensibles */}
        <Card>
          {isFriend && <TextRow label={`Retirer ${firstName} des amis`} danger onPress={confirmUnfriend} disabled={busy} />}
          <TextRow label={`Bloquer ${name}`} danger onPress={confirmBlock} disabled={busy} last />
        </Card>
      </ScrollView>
    </>
  );
}

function Card({ children }: { children: ReactNode }) {
  return <View style={styles.card}>{children}</View>;
}

function ActionButton({ icon, label, color, onPress }: { icon: IconName; label: string; color: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.action, pressed && { backgroundColor: Colors.hover }]}
    >
      <Ionicons name={icon} size={24} color={color} />
      <Text style={styles.actionLabel}>{label}</Text>
    </Pressable>
  );
}

function Row({
  icon,
  label,
  value,
  swatch,
  onPress,
  last,
}: {
  icon: IconName;
  label: string;
  value?: string;
  /** Pastille de couleur à côté de la valeur */
  swatch?: string;
  onPress: () => void;
  last?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: Colors.hover }]}
    >
      <Ionicons name={icon} size={22} color={Colors.text} />
      <View style={[styles.rowBody, !last && styles.rowBorder]}>
        <Text style={styles.rowLabel}>{label}</Text>
        {swatch && <View style={[styles.swatch, { backgroundImage: swatch }]} />}
        {value ? <Text style={styles.rowValue} numberOfLines={1}>{value}</Text> : null}
        <Ionicons name="chevron-forward" size={18} color={Colors.faint} />
      </View>
    </Pressable>
  );
}

function GroupRow({
  leading,
  title,
  subtitle,
  onPress,
  chevron,
  last,
}: {
  leading: ReactNode;
  title: string;
  subtitle?: string;
  onPress: () => void;
  chevron?: boolean;
  last?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: Colors.hover }]}
    >
      {leading}
      <View style={[styles.rowBody, { paddingVertical: 12 }, !last && styles.rowBorder]}>
        <View style={{ flex: 1 }}>
          <Text style={styles.rowLabel} numberOfLines={1}>
            {title}
          </Text>
          {!!subtitle && (
            <Text style={styles.rowSub} numberOfLines={1}>
              {subtitle}
            </Text>
          )}
        </View>
        {chevron && <Ionicons name="chevron-forward" size={18} color={Colors.faint} />}
      </View>
    </Pressable>
  );
}

function TextRow({
  label,
  danger,
  onPress,
  disabled,
  last,
}: {
  label: string;
  danger?: boolean;
  onPress: () => void;
  disabled?: boolean;
  last?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [styles.textRow, pressed && { backgroundColor: Colors.hover }, disabled && { opacity: 0.5 }]}
    >
      <View style={[styles.textRowBody, !last && styles.rowBorder]}>
        <Text style={[styles.rowLabel, danger && { color: Colors.error }]} numberOfLines={1}>
          {label}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  page: { padding: 16, gap: 18, paddingBottom: 48 },
  headerAction: { fontSize: 16, fontWeight: '600' },
  identity: { alignItems: 'center', gap: 4, paddingTop: 4 },
  name: { fontSize: 26, fontWeight: '700', color: Colors.text, textAlign: 'center', marginTop: 10 },
  handle: { fontSize: 14, color: Colors.faint },
  status: { fontSize: 14, color: Colors.muted },
  actions: { flexDirection: 'row', gap: 10 },
  action: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
    paddingVertical: 12,
    borderRadius: Radius.lg,
    backgroundColor: Colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border2,
  },
  actionLabel: { fontSize: 13, fontWeight: '600', color: Colors.text },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border2,
    overflow: 'hidden',
  },
  bio: { padding: 16, gap: 10 },
  bioText: { fontSize: 15, lineHeight: 22, color: Colors.text },
  socials: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  social: { borderWidth: 1, borderRadius: Radius.sm, paddingHorizontal: 10, paddingVertical: 5 },
  socialText: { fontSize: 13, fontWeight: '600' },
  sectionTitle: { fontSize: 17, fontWeight: '700', color: Colors.text, paddingHorizontal: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingLeft: 16 },
  rowBody: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 15, paddingRight: 14 },
  rowBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Colors.border2 },
  rowLabel: { flex: 1, fontSize: 16, color: Colors.text },
  rowSub: { fontSize: 13, color: Colors.muted, marginTop: 2 },
  rowValue: { fontSize: 15, color: Colors.faint, maxWidth: 140 },
  swatch: { width: 16, height: 16, borderRadius: 8 },
  groupIcon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  textRow: { paddingLeft: 16 },
  textRowBody: { paddingVertical: 15, paddingRight: 16 },
});
