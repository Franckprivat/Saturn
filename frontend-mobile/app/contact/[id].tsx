import { useEffect, useMemo, useState } from 'react';
import { ReportSheet } from '@/components/report-sheet';
import { ActivityIndicator, Alert, Linking, Pressable, ScrollView, Share, Text, View } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { Icon } from '@/components/icon';

import { Avatar } from '@/components/avatar';
import { ActionButton, Card, GroupRow, Row, TextRow } from '@/components/info';
import { ConversationSettingsCard } from '@/components/chat/conversation-settings-card';
import { AddToGroupSheet, ListPickerSheet } from '@/components/chat/contact-sheets';
import { clearConversation, exportConversation, updateConversationSettings } from '@/lib/conversation-settings';
import { EmptyState } from '@/components/ui';
import { Colors, Fonts, Radius, themedStyles } from '@/constants/theme';
import { api } from '@/lib/api';
import { authClient } from '@/lib/auth-client';
import { colorLabel, makeConvTheme, wallpaperLabel } from '@/lib/conv-theme';
import { displayName, formatLastSeen, otherParticipant } from '@/lib/format';
import type { ChatMessage, ChatUser, Conversation } from '@/lib/types';
import { loadConversations } from '@/hooks/use-realtime';
import { useChatStore } from '@/store/chat';
import { useAlias, useConvPrefs } from '@/store/conv-prefs';
import { usePresenceStore } from '@/store/presence';

interface PublicProfile {
  bio?: string | null;
  lastSeenAt?: string | null;
  socialLinks?: Record<string, string> | null;
}

interface CommonGroup {
  id: string;
  name?: string | null;
  image?: string | null;
  participants: { user: ChatUser }[];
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
  const [reporting, setReporting] = useState(false);
  const conv = storeConv ?? fetchedConv;
  const contact = conv?.type === 'DM' ? otherParticipant(conv, myId) : undefined;

  const alias = useAlias(contact?.id);
  const prefs = useConvPrefs(id);
  const theme = useMemo(() => makeConvTheme(prefs.bubble), [prefs.bubble]);
  const online = usePresenceStore((s) => (contact ? !!s.online[contact.id] : false));
  const lastSeen = usePresenceStore((s) => (contact ? s.lastSeen[contact.id] : undefined));

  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [pinnedCount, setPinnedCount] = useState<number | null>(null);
  const [fileCount, setFileCount] = useState<number | null>(null);
  const [isFriend, setIsFriend] = useState(false);
  const [busy, setBusy] = useState(false);
  const [sheet, setSheet] = useState<'list' | 'group' | null>(null);
  const [serverGroups, setServerGroups] = useState<CommonGroup[] | null>(null);

  // La conversation détaillée joint aussi ses fichiers partagés
  useEffect(() => {
    api<Conversation>(`/conversations/${id}`)
      .then((c) => {
        setFileCount((c.messages ?? []).filter((m) => m.fileUrl && !m.deletedAt).length);
        if (!useChatStore.getState().conversations.some((x) => x.id === id)) setFetchedConv(c);
      })
      .catch(() => {});
  }, [id]);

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

  // Groupes où se trouvent les deux personnes : demandés au serveur (même ceux
  // qui ne sont pas encore chargés dans la liste), sinon déduits de la liste
  useEffect(() => {
    if (!contact?.id) return;
    api<CommonGroup[]>(`/conversations/common/${contact.id}`).then(setServerGroups).catch(() => setServerGroups(null));
  }, [contact?.id, conversations.length]);
  const commonGroups: CommonGroup[] = useMemo(
    () =>
      serverGroups ??
      (contact
        ? conversations.filter(
            (c) => c.type === 'GROUP' && c.participants.some((p) => p.user.id === contact.id),
          )
        : []),
    [serverGroups, conversations, contact],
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

  const favorite = !!conv.mySettings?.favoriteAt;

  const shareExport = async () => {
    try {
      const text = await exportConversation(id);
      await Share.share({ title: `Discussion avec ${name}`, message: text });
    } catch (e) {
      Alert.alert('Export impossible', (e as Error).message);
    }
  };

  const confirmClear = () =>
    Alert.alert(
      'Effacer la discussion ?',
      `Les messages disparaissent de ton côté seulement : ${name} garde toute la discussion.`,
      [
        { text: 'Annuler', style: 'cancel' },
        { text: 'Effacer', style: 'destructive', onPress: () => void clearConversation(id) },
      ],
    );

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
            icon="images-outline"
            label="Médias et fichiers"
            value={fileCount != null ? String(fileCount) : undefined}
            onPress={() => router.push({ pathname: '/contact/media', params: { id } })}
          />
          <Row
            icon="pin-outline"
            label="Messages épinglés"
            value={pinnedCount != null ? String(pinnedCount) : undefined}
            onPress={() => router.push({ pathname: '/contact/messages', params: { id, mode: 'pinned' } })}
          />
          <Row
            icon="star-outline"
            label="Messages importants"
            onPress={() => router.push({ pathname: '/contact/messages', params: { id, mode: 'starred' } })}
            last
          />
        </Card>

        <ConversationSettingsCard conversationId={id} />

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
                  <Icon name="add" size={26} color={Colors.text} />
                </View>
              }
              title={`Créer un groupe avec ${firstName}`}
              onPress={() => router.push({ pathname: '/new-group', params: { with: contact.id } })}
            />
            <GroupRow
              leading={
                <View style={[styles.groupIcon, { backgroundColor: Colors.hover }]}>
                  <Icon name="person-add-outline" size={22} color={Colors.text} />
                </View>
              }
              title="Ajouter au groupe"
              onPress={() => setSheet('group')}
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

        {/* Partager, favoris, listes, export */}
        <Card>
          <TextRow
            label="Partager le contact"
            accent
            onPress={() => router.push({ pathname: '/send-profile', params: { userId: contact.id, name } })}
          />
          <TextRow
            label={favorite ? 'Retirer des favoris' : 'Ajouter aux favoris'}
            accent
            onPress={() => void updateConversationSettings(id, { favorite: !favorite })}
          />
          <TextRow label="Ajouter à une liste" accent onPress={() => setSheet('list')} />
          <TextRow label="Exporter la discussion" accent onPress={shareExport} />
          <TextRow label="Effacer la discussion" danger onPress={confirmClear} last />
        </Card>

        {/* Actions sensibles */}
        <Card>
          {isFriend && <TextRow label={`Retirer ${firstName} des amis`} danger onPress={confirmUnfriend} disabled={busy} />}
          <TextRow label={`Bloquer ${name}`} danger onPress={confirmBlock} disabled={busy} />
          <TextRow label={`Signaler ${name}`} danger onPress={() => setReporting(true)} disabled={busy} last />
        </Card>
      </ScrollView>
      <ReportSheet
        target={reporting ? { type: 'USER', label: name, userId: contact.id } : null}
        followUp={{
          label: `Bloquer ${name}`,
          run: async () => {
            await api(`/friends/block/${contact.id}`, { method: 'POST' });
            await loadConversations().catch(() => {});
            setReporting(false);
            leaveTo();
          },
        }}
        onClose={() => setReporting(false)}
      />
      <ListPickerSheet visible={sheet === 'list'} conversationId={id} title={name} onClose={() => setSheet(null)} />
      <AddToGroupSheet
        visible={sheet === 'group'}
        contactId={contact.id}
        contactName={firstName}
        myId={myId}
        onClose={() => setSheet(null)}
      />
    </>
  );
}

const styles = themedStyles(() => ({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  page: { padding: 16, gap: 18, paddingBottom: 48 },
  headerAction: { fontSize: 16, fontFamily: Fonts.semibold },
  identity: { alignItems: 'center', gap: 4, paddingTop: 4 },
  name: { fontSize: 26, fontFamily: Fonts.headingBold, color: Colors.text, textAlign: 'center', marginTop: 10 },
  handle: { fontSize: 14, fontFamily: Fonts.regular, color: Colors.faint },
  status: { fontSize: 14, fontFamily: Fonts.regular, color: Colors.muted },
  actions: { flexDirection: 'row', gap: 10 },
  bio: { padding: 16, gap: 10 },
  bioText: { fontSize: 15, fontFamily: Fonts.regular, lineHeight: 22, color: Colors.text },
  socials: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  social: { borderWidth: 1, borderRadius: Radius.sm, paddingHorizontal: 10, paddingVertical: 5 },
  socialText: { fontSize: 13, fontFamily: Fonts.semibold },
  sectionTitle: { fontSize: 17, fontFamily: Fonts.bold, color: Colors.text, paddingHorizontal: 4 },
  groupIcon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
}));
