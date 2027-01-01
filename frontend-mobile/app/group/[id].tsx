import { useCallback, useEffect, useMemo, useState } from 'react';
import { ReportSheet } from '@/components/report-sheet';
import { ActivityIndicator, Alert, Pressable, ScrollView, Share, Text, View } from 'react-native';
import { Stack, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Icon } from '@/components/icon';

import { Avatar } from '@/components/avatar';
import { ActionButton, Card, GroupRow, Row, TextRow } from '@/components/info';
import { ConversationSettingsCard } from '@/components/chat/conversation-settings-card';
import { EmptyState } from '@/components/ui';
import { Colors, Fonts, Radius, themedStyles } from '@/constants/theme';
import { api } from '@/lib/api';
import { authClient } from '@/lib/auth-client';
import { SERVER_URL } from '@/lib/config';
import { colorLabel, makeConvTheme, wallpaperLabel } from '@/lib/conv-theme';
import { displayName } from '@/lib/format';
import type { ChatUser, Conversation } from '@/lib/types';
import { loadConversations } from '@/hooks/use-realtime';
import { useConvPrefs, useConvPrefsStore } from '@/store/conv-prefs';
import { usePresenceStore } from '@/store/presence';

type Member = Conversation['participants'][number];

/**
 * Infos d'un groupe (ouvertes en touchant son nom dans la discussion) : mêmes
 * fonctions que le panneau du groupe sur le site.
 */
export default function GroupScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: session } = authClient.useSession();
  const myId = session?.user?.id;
  const prefs = useConvPrefs(id);
  const theme = useMemo(() => makeConvTheme(prefs.bubble), [prefs.bubble]);
  const aliases = useConvPrefsStore((s) => s.aliases);
  const online = usePresenceStore((s) => s.online);

  const [group, setGroup] = useState<Conversation | null>(null);
  const [reporting, setReporting] = useState(false);
  const [error, setError] = useState('');
  const [pinnedCount, setPinnedCount] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  const reload = useCallback(() => {
    api<Conversation>(`/conversations/${id}`)
      .then((c) => {
        setGroup(c);
        setError('');
      })
      .catch((e: Error) => setError(e.message || 'Erreur'));
  }, [id]);

  // Rechargé à chaque retour sur l'écran (après une modification ou un ajout)
  useFocusEffect(reload);

  useEffect(() => {
    api<unknown[]>(`/conversations/${id}/messages/pinned`)
      .then((list) => setPinnedCount(list.length))
      .catch(() => setPinnedCount(null));
  }, [id]);

  if (error && !group) return <EmptyState icon="alert-circle-outline" title="Groupe introuvable" text={error} />;
  if (!group) {
    return (
      <View style={styles.center}>
        <ActivityIndicator color={theme.accent} />
      </View>
    );
  }

  const name = group.name || 'Groupe';
  const members = [...group.participants].sort((a, b) => {
    // Moi d'abord, puis les admins, puis par nom
    if (a.user.id === myId) return -1;
    if (b.user.id === myId) return 1;
    if (a.role !== b.role) return a.role === 'ADMIN' ? -1 : 1;
    return displayName(a.user).localeCompare(displayName(b.user));
  });
  const isAdmin = group.participants.some((p) => p.user.id === myId && p.role === 'ADMIN');
  // Mêmes règles que le backend : le créateur est intouchable et seul lui gère
  // les autres admins tant qu'il est dans le groupe
  const creatorId = group.creatorId ?? null;
  const creatorPresent = !!creatorId && group.participants.some((p) => p.user.id === creatorId);
  const isOwner = !!creatorId && creatorId === myId;
  const canManage = (m: Member) =>
    isAdmin && m.user.id !== myId && m.user.id !== creatorId && (m.role !== 'ADMIN' || isOwner || !creatorPresent);
  const canDelete = isAdmin && (isOwner || !creatorPresent);
  const fileCount = (group.messages ?? []).filter((m) => m.fileUrl && !m.deletedAt).length;
  const nameOf = (u: ChatUser) => aliases[u.id] || displayName(u);

  const run = async (action: () => Promise<unknown>, failTitle: string) => {
    setBusy(true);
    try {
      await action();
      reload();
      loadConversations().catch(() => {});
    } catch (e) {
      Alert.alert(failTitle, (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const manageMember = (m: Member) => {
    const who = nameOf(m.user);
    const admin = m.role === 'ADMIN';
    Alert.alert(who, undefined, [
      {
        text: admin ? 'Retirer le rôle d’admin' : 'Nommer admin',
        onPress: () =>
          run(
            () => api(`/conversations/${id}/members/${m.user.id}/role`, { method: 'PATCH', body: { role: admin ? 'MEMBER' : 'ADMIN' } }),
            'Changement de rôle impossible',
          ),
      },
      {
        text: 'Retirer du groupe',
        style: 'destructive',
        onPress: () =>
          run(() => api(`/conversations/${id}/members/${m.user.id}`, { method: 'DELETE' }), 'Exclusion impossible'),
      },
      { text: 'Annuler', style: 'cancel' },
    ]);
  };

  const openMember = (m: Member) => {
    if (m.user.id === myId) return;
    if (canManage(m)) return manageMember(m);
  };

  const shareInvite = async () => {
    try {
      const { token } = await api<{ token: string }>(`/conversations/${id}/invite`, { method: 'POST' });
      const link = `${SERVER_URL}/join/${token}`;
      await Share.share({ message: `Rejoins le groupe « ${name} » sur Saturn : ${link}` });
    } catch (e) {
      Alert.alert('Lien indisponible', (e as Error).message);
    }
  };

  const confirmLeave = () =>
    Alert.alert(`Quitter « ${name} » ?`, 'Tu ne recevras plus les messages de ce groupe.', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Quitter',
        style: 'destructive',
        onPress: () =>
          run(async () => {
            await api(`/conversations/${id}/leave`, { method: 'POST' });
            router.dismissAll();
          }, 'Impossible de quitter le groupe'),
      },
    ]);

  const confirmDelete = () =>
    Alert.alert(`Supprimer « ${name} » ?`, 'Le groupe et ses messages seront supprimés pour tout le monde.', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Supprimer',
        style: 'destructive',
        onPress: () =>
          run(async () => {
            await api(`/conversations/${id}`, { method: 'DELETE' });
            router.dismissAll();
          }, 'Suppression impossible'),
      },
    ]);

  return (
    <>
      <Stack.Screen
        options={{
          title: '',
          headerTintColor: theme.accent,
          headerStyle: { backgroundColor: Colors.bg },
          headerRight: isAdmin
            ? () => (
                <Pressable
                  onPress={() => router.push({ pathname: '/group/edit', params: { id } })}
                  hitSlop={8}
                  accessibilityRole="button"
                >
                  <Text style={[styles.headerAction, { color: theme.accent }]}>Modifier</Text>
                </Pressable>
              )
            : undefined,
        }}
      />
      <ScrollView contentContainerStyle={styles.page}>
        <View style={styles.identity}>
          <Avatar name={name} image={group.image} size={104} />
          <Text style={styles.name} numberOfLines={2}>
            {name}
          </Text>
          <Text style={styles.status}>Groupe · {group.participants.length} membres</Text>
        </View>

        <View style={styles.actions}>
          <ActionButton icon="chatbubble-outline" label="Message" color={theme.accent} onPress={() => router.back()} />
          <ActionButton
            icon="search-outline"
            label="Rechercher"
            color={theme.accent}
            onPress={() => router.push({ pathname: '/contact/messages', params: { id, mode: 'search' } })}
          />
          {isAdmin ? (
            <ActionButton
              icon="person-add-outline"
              label="Ajouter"
              color={theme.accent}
              onPress={() => router.push({ pathname: '/group/add-members', params: { id } })}
            />
          ) : (
            <ActionButton
              icon="color-palette-outline"
              label="Thème"
              color={theme.accent}
              onPress={() => router.push({ pathname: '/contact/edit', params: { id } })}
            />
          )}
        </View>

        {!!group.description && (
          <Card>
            <Text style={styles.description}>{group.description}</Text>
          </Card>
        )}

        <Card>
          <Row
            icon="images-outline"
            label="Médias et fichiers"
            value={String(fileCount)}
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
            onPress={() => router.push({ pathname: '/contact/edit', params: { id } })}
          />
          <Row
            icon="image-outline"
            label="Fond de la discussion"
            value={wallpaperLabel(prefs.wallpaper)}
            onPress={() => router.push({ pathname: '/contact/edit', params: { id } })}
            last
          />
        </Card>

        <View style={{ gap: 8 }}>
          <Text style={styles.sectionTitle}>{group.participants.length} membres</Text>
          <Card>
            {isAdmin && (
              <>
                <GroupRow
                  leading={
                    <View style={[styles.roundIcon, { backgroundColor: theme.soft }]}>
                      <Icon name="person-add" size={20} color={theme.accent} />
                    </View>
                  }
                  title="Ajouter des membres"
                  onPress={() => router.push({ pathname: '/group/add-members', params: { id } })}
                />
                <GroupRow
                  leading={
                    <View style={[styles.roundIcon, { backgroundColor: theme.soft }]}>
                      <Icon name="link" size={20} color={theme.accent} />
                    </View>
                  }
                  title="Inviter avec un lien"
                  onPress={shareInvite}
                />
              </>
            )}
            {members.map((m, i) => (
              <GroupRow
                key={m.user.id}
                leading={<Avatar user={m.user} size={44} online={!!online[m.user.id]} />}
                title={m.user.id === myId ? 'Vous' : nameOf(m.user)}
                subtitle={m.user.bio || undefined}
                trailing={
                  m.user.id === creatorId ? (
                    <Text style={[styles.badge, { color: theme.accent, backgroundColor: theme.soft }]}>Créateur</Text>
                  ) : m.role === 'ADMIN' ? (
                    <Text style={[styles.badge, { color: theme.accent, backgroundColor: theme.soft }]}>Admin</Text>
                  ) : undefined
                }
                onPress={() => openMember(m)}
                disabled={!canManage(m)}
                last={i === members.length - 1}
              />
            ))}
          </Card>
        </View>

        <Card>
          <TextRow label="Signaler le groupe" danger onPress={() => setReporting(true)} disabled={busy} />
          <TextRow label="Quitter le groupe" danger onPress={confirmLeave} disabled={busy} last={!canDelete} />
          {canDelete && <TextRow label="Supprimer le groupe" danger onPress={confirmDelete} disabled={busy} last />}
        </Card>
      </ScrollView>
      <ReportSheet
        target={reporting ? { type: 'GROUP', label: `le groupe « ${name} »`, conversationId: id } : null}
        followUp={{
          label: 'Quitter le groupe',
          run: async () => {
            await api(`/conversations/${id}/leave`, { method: 'POST' });
            setReporting(false);
            router.dismissAll();
          },
        }}
        onClose={() => setReporting(false)}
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
  status: { fontSize: 14, fontFamily: Fonts.regular, color: Colors.muted },
  actions: { flexDirection: 'row', gap: 10 },
  description: { padding: 16, fontSize: 15, fontFamily: Fonts.regular, lineHeight: 22, color: Colors.text },
  sectionTitle: { fontSize: 17, fontFamily: Fonts.bold, color: Colors.text, paddingHorizontal: 4 },
  roundIcon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  badge: {
    fontSize: 12,
    fontFamily: Fonts.bold,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: Radius.full,
    overflow: 'hidden',
  },
}));
