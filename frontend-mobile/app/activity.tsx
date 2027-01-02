import { useCallback, useState, type ReactNode } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack, router, useFocusEffect } from 'expo-router';
import { Avatar } from '@/components/ui/avatar';
import { Icon } from '@/components/ui/icon';
import { EmptyState, Loading } from '@/components/ui';
import { Colors, Fonts, Radius, themedStyles } from '@/constants/theme';
import { api } from '@/lib/api';
import { authClient } from '@/lib/auth-client';
import { refreshFriendRequests } from '@/hooks/use-realtime';
import { useActivityStore, useHelloFriends } from '@/store/activity';
import type { Conversation } from '@/lib/types';

/** « Il y a 5 min », « Hier »… (même texte que la cloche du site). */
function relative(iso: string, now: number) {
  const d = new Date(iso);
  const min = Math.floor((now - d.getTime()) / 60000);
  if (min < 1) return "À l'instant";
  if (min < 60) return `Il y a ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `Il y a ${h} h`;
  if (h < 48) return 'Hier';
  return d.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short' });
}

const nameOf = (u?: { nickname?: string | null } | null) => u?.nickname || 'Quelqu’un';

/**
 * Activité : demandes d'amis, invitations de communauté, demandes d'adhésion
 * à valider et appels manqués, avec une réponse en un geste (cloche du site).
 */
export default function ActivityScreen() {
  const { data: session } = authClient.useSession();
  const myId = session?.user?.id;
  const { loaded, friendRequests, invites, joinRequests, missedCalls, refresh, drop } = useActivityStore();
  const [busy, setBusy] = useState<string | null>(null);
  const [done, setDone] = useState<Record<string, string>>({});
  const [refreshing, setRefreshing] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const hello = useHelloFriends();

  useFocusEffect(
    useCallback(() => {
      setNow(Date.now());
      void refresh(myId);
    }, [refresh, myId]),
  );

  const onRefresh = async () => {
    setRefreshing(true);
    setNow(Date.now());
    await refresh(myId);
    setRefreshing(false);
  };

  /** Exécute une réponse, affiche un court retour, puis retire la ligne. */
  const act = async (key: string, kind: 'friend' | 'invite' | 'join', id: string, path: string, label: string) => {
    setBusy(key);
    try {
      await api(path, { method: 'POST' });
      setDone((d) => ({ ...d, [key]: label }));
      setTimeout(() => {
        drop(kind, id);
        if (kind === 'friend' && myId) void refreshFriendRequests(myId);
      }, 700);
    } catch {
      setDone((d) => ({ ...d, [key]: 'Déjà traité ou expiré' }));
      setTimeout(() => drop(kind, id), 1200);
    } finally {
      setBusy(null);
    }
  };

  /** Ouvre (ou crée) la discussion privée avec un nouvel ami. */
  const writeTo = async (userId: string) => {
    try {
      const conv = await api<Conversation>('/conversations/dm', { body: { userId } });
      router.push({ pathname: '/chat/[id]', params: { id: conv.id } });
    } catch {
      /* hors ligne : la ligne reste, on pourra réessayer */
    }
  };

  const pending = friendRequests.length + invites.length + joinRequests.length;
  const empty = loaded && pending === 0 && missedCalls.length === 0 && hello.length === 0;

  const actions = (key: string, onNo: () => void, onYes: () => void, yes: string, no = 'Refuser') =>
    done[key] ? (
      <Text style={styles.done}>{done[key]}</Text>
    ) : (
      <View style={styles.buttons}>
        <Btn kind="no" disabled={busy === key} onPress={onNo}>
          {no}
        </Btn>
        <Btn kind="yes" disabled={busy === key} onPress={onYes}>
          {yes}
        </Btn>
      </View>
    );

  return (
    <>
      <Stack.Screen options={{ title: 'Activité' }} />
      {!loaded ? (
        <Loading />
      ) : empty ? (
        <ScrollView
          contentContainerStyle={{ flexGrow: 1 }}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />}
        >
          <EmptyState
            icon="notifications-outline"
            title="Rien de nouveau"
            text="Les demandes d’amis, les nouveaux amis, les invitations et les appels manqués apparaîtront ici."
          />
        </ScrollView>
      ) : (
        <ScrollView
          contentContainerStyle={styles.container}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />}
        >
          {pending > 0 && <SectionTitle count={pending}>À traiter</SectionTitle>}

          {friendRequests.map((f) => {
            const key = `f-${f.id}`;
            return (
              <Card
                key={key}
                left={<Avatar user={f.requester} size={44} />}
                title={
                  <>
                    {nameOf(f.requester)} <Text style={styles.soft}>veut devenir ton ami</Text>
                  </>
                }
                time={relative(f.createdAt, now)}
              >
                {actions(
                  key,
                  () => act(key, 'friend', f.id, `/friends/requests/${f.id}/decline`, 'Demande refusée'),
                  () => act(key, 'friend', f.id, `/friends/requests/${f.id}/accept`, 'Vous êtes amis'),
                  'Accepter',
                )}
              </Card>
            );
          })}

          {invites.map((i) => {
            const key = `i-${i.id}`;
            return (
              <Card
                key={key}
                left={<Avatar name={i.community.name} image={i.community.image} size={44} />}
                title={
                  <>
                    {nameOf(i.inviter)} <Text style={styles.soft}>t’invite dans</Text> {i.community.name}
                  </>
                }
                body={i.message || undefined}
                time={relative(i.createdAt, now)}
              >
                {actions(
                  key,
                  () => act(key, 'invite', i.id, `/community-invitations/${i.id}/decline`, 'Invitation refusée'),
                  () => act(key, 'invite', i.id, `/community-invitations/${i.id}/accept`, 'Communauté rejointe'),
                  'Rejoindre',
                )}
              </Card>
            );
          })}

          {joinRequests.map((j) => {
            const key = `j-${j.id}`;
            const base = `/communities/${j.community.id}/join-requests/${j.id}`;
            return (
              <Card
                key={key}
                left={<Avatar user={j.user} size={44} />}
                title={
                  <>
                    {nameOf(j.user)} <Text style={styles.soft}>demande à rejoindre</Text> {j.community.name}
                  </>
                }
                body={j.message || undefined}
                time={relative(j.createdAt, now)}
              >
                {actions(
                  key,
                  () => act(key, 'join', j.id, `${base}/reject`, 'Demande refusée'),
                  () => act(key, 'join', j.id, `${base}/approve`, 'Membre ajouté'),
                  'Accepter',
                )}
              </Card>
            );
          })}

          {hello.length > 0 && <SectionTitle count={hello.length}>Nouveaux amis</SectionTitle>}
          {hello.map((f) => (
            <Card
              key={`h-${f.id}`}
              left={<Avatar user={f} size={44} />}
              title={
                <>
                  <Text style={styles.soft}>Écris à</Text> {nameOf(f)}
                </>
              }
              body="Vous êtes amis depuis peu : envoie-lui un premier message."
              time={f.friendsSince ? relative(f.friendsSince, now) : undefined}
            >
              <View style={styles.buttons}>
                <Btn kind="yes" onPress={() => writeTo(f.id)}>
                  Écrire
                </Btn>
              </View>
            </Card>
          ))}

          {missedCalls.length > 0 && <SectionTitle count={missedCalls.length}>Appels manqués</SectionTitle>}
          {missedCalls.map((c) => {
            const name = c.withNickname || c.withName;
            return (
              <Pressable
                key={c.id}
                onPress={() => c.conversationId && router.push({ pathname: '/chat/[id]', params: { id: c.conversationId } })}
                disabled={!c.conversationId}
                accessibilityRole="button"
                style={({ pressed }) => [styles.card, styles.callRow, pressed && { backgroundColor: Colors.hover }]}
              >
                <Avatar name={name} image={c.withImage} size={44} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.title} numberOfLines={1}>
                    {name}
                  </Text>
                  <Text style={[styles.time, { color: Colors.error }]}>
                    {c.type === 'video' ? 'Appel vidéo manqué' : 'Appel manqué'} · {relative(c.createdAt, now)}
                  </Text>
                </View>
                <Icon name={c.type === 'video' ? 'videocam-outline' : 'call-outline'} size={20} color={Colors.primaryText} />
              </Pressable>
            );
          })}
        </ScrollView>
      )}
    </>
  );
}

function SectionTitle({ children, count }: { children: ReactNode; count?: number }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionText}>{children}</Text>
      {count ? (
        <View style={styles.count}>
          <Text style={styles.countText}>{count}</Text>
        </View>
      ) : null}
    </View>
  );
}

function Card({
  left,
  title,
  body,
  time,
  children,
}: {
  left: ReactNode;
  title: ReactNode;
  body?: string;
  time?: string;
  children?: ReactNode;
}) {
  return (
    <View style={styles.card}>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        {left}
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>{title}</Text>
          {body ? (
            <Text style={styles.body} numberOfLines={2}>
              {body}
            </Text>
          ) : null}
          {time ? <Text style={styles.time}>{time}</Text> : null}
        </View>
      </View>
      {children}
    </View>
  );
}

function Btn({ kind, disabled, onPress, children }: { kind: 'yes' | 'no'; disabled?: boolean; onPress: () => void; children: ReactNode }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.btn,
        kind === 'yes' ? { backgroundColor: Colors.primary } : styles.btnNo,
        (pressed || disabled) && { opacity: 0.7 },
      ]}
    >
      <Text style={[styles.btnText, { color: kind === 'yes' ? '#fff' : Colors.error }]}>{children}</Text>
    </Pressable>
  );
}

const styles = themedStyles(() => ({
  container: { padding: 12, gap: 8, paddingBottom: 32 },
  section: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 6, paddingTop: 8, paddingBottom: 2 },
  sectionText: { fontSize: 12, fontFamily: Fonts.bold, color: Colors.faint, textTransform: 'uppercase', letterSpacing: 1 },
  count: { minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 5, backgroundColor: Colors.primary, alignItems: 'center', justifyContent: 'center' },
  countText: { color: '#fff', fontSize: 11, fontFamily: Fonts.bold },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    padding: 12,
    gap: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border2,
  },
  callRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { fontSize: 15, fontFamily: Fonts.semibold, color: Colors.text, lineHeight: 20 },
  soft: { fontFamily: Fonts.regular, color: Colors.muted },
  body: { fontSize: 13, fontFamily: Fonts.regular, color: Colors.muted, marginTop: 2 },
  time: { fontSize: 12, fontFamily: Fonts.regular, color: Colors.faint, marginTop: 3 },
  buttons: { flexDirection: 'row', gap: 8 },
  btn: { flex: 1, borderRadius: Radius.md, paddingVertical: 9, alignItems: 'center' },
  btnNo: { backgroundColor: 'rgba(179, 38, 30, 0.08)', borderWidth: 1, borderColor: 'rgba(179, 38, 30, 0.25)' },
  btnText: { fontSize: 14, fontFamily: Fonts.bold },
  done: { textAlign: 'center', fontSize: 13, fontFamily: Fonts.semibold, color: Colors.success, paddingVertical: 6 },
}));
