import { useCallback, useMemo, useState } from 'react';
import { Alert, Pressable, RefreshControl, ScrollView, Share, StyleSheet, Switch, Text, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Icon } from '@/components/icon';
import { Avatar } from '@/components/avatar';
import { ActionList, GroupTitle, PillAction, Sheet, communityStyles, type SheetAction } from '@/components/community-ui';
import { SettingsCard, SettingsRow } from '@/components/settings';
import { Badge, Button, EmptyState, ErrorText, Loading, TextField } from '@/components/ui';
import { Colors, Fonts, Radius, themedStyles } from '@/constants/theme';
import { api } from '@/lib/api';
import { authClient } from '@/lib/auth-client';
import { inviteMessage } from '@/lib/community-links';
import { displayName } from '@/lib/format';
import type { Channel, ChatUser, CommunityDetail, CommunityRole, Conversation } from '@/lib/types';
import { usePresenceStore } from '@/store/presence';

type Member = CommunityDetail['members'][number];

/** Réglages d'invitation (GET /communities/:id/invite-settings) : rôle minimal par action. */
interface InviteSettings {
  joinPolicy: 'OPEN' | 'APPROVAL';
  permissions: Partial<Record<'invite' | 'createLink' | 'approveRequests', CommunityRole>>;
}

interface JoinRequest {
  id: string;
  message?: string | null;
  createdAt: string;
  user: ChatUser;
  mutualFriendsCount?: number;
}

const ROLE_LABELS: Record<CommunityRole, string> = {
  OWNER: 'Propriétaire',
  ADMIN: 'Admin',
  MODERATOR: 'Modérateur',
  MEMBER: 'Membre',
};
const RANK: Record<CommunityRole, number> = { OWNER: 3, ADMIN: 2, MODERATOR: 1, MEMBER: 0 };
const canManage = (r: CommunityRole) => RANK[r] >= RANK.MODERATOR;
const canAdmin = (r: CommunityRole) => RANK[r] >= RANK.ADMIN;

/** Nombre de membres affichés avant « Voir tout ». */
const MEMBERS_PREVIEW = 8;

function plural(n: number, one: string, many: string) {
  return `${n} ${n > 1 ? many : one}`;
}

function ChannelRow({ channel, last, onLongPress }: { channel: Channel; last: boolean; onLongPress?: () => void }) {
  return (
    <Pressable
      onPress={() => {
        if (!channel.conversationId) return;
        router.push({
          pathname: '/chat/[id]',
          params: { id: channel.conversationId, title: channel.name, channel: '1' },
        });
      }}
      onLongPress={onLongPress}
      delayLongPress={350}
      style={({ pressed }) => [communityStyles.row, pressed && { backgroundColor: Colors.hover }]}
      accessibilityRole="button"
      accessibilityHint={onLongPress ? 'Appui long pour supprimer le salon' : undefined}
    >
      <View style={styles.hash}>
        <Text style={styles.hashText}>#</Text>
      </View>
      <View style={[communityStyles.rowBody, styles.channelBody, !last && communityStyles.rowBorder]}>
        <Text style={styles.channelName} numberOfLines={1}>
          {channel.name}
        </Text>
        <Icon name="chevron-forward" size={18} color={Colors.faint} />
      </View>
    </Pressable>
  );
}

export default function CommunityScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [community, setCommunity] = useState<CommunityDetail | null>(null);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [showAllMembers, setShowAllMembers] = useState(false);
  const [sheet, setSheet] = useState<null | 'invite' | 'edit' | 'channel' | 'member' | 'requests'>(null);
  const [settings, setSettings] = useState<InviteSettings | null>(null);
  const [requests, setRequests] = useState<JoinRequest[]>([]);
  const [selected, setSelected] = useState<Member | null>(null);

  const presence = usePresenceStore((s) => s.online);
  const { data: session } = authClient.useSession();
  const myId = session?.user?.id;
  const isOnline = (userId: string) => userId === myId || !!presence[userId];

  const load = useCallback(async () => {
    try {
      const detail = await api<CommunityDetail>(`/communities/${id}`);
      setCommunity(detail);
      setError('');
      const s = await api<InviteSettings>(`/communities/${id}/invite-settings`).catch(() => null);
      setSettings(s);
      const minApprove = s?.permissions.approveRequests ?? 'MODERATOR';
      setRequests(
        RANK[detail.myRole] >= RANK[minApprove]
          ? await api<JoinRequest[]>(`/communities/${id}/join-requests`).catch(() => [])
          : [],
      );
    } catch (e) {
      setError((e as Error).message);
    }
  }, [id]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const members = useMemo(
    () =>
      [...(community?.members ?? [])].sort(
        (a, b) => RANK[b.role] - RANK[a.role] || displayName(a.user).localeCompare(displayName(b.user)),
      ),
    [community],
  );

  if (error && !community) {
    return <EmptyState icon="alert-circle-outline" title="Communauté indisponible" text={error} />;
  }
  if (!community) return <Loading />;

  const myRole = community.myRole;
  const allowed = (action: keyof InviteSettings['permissions'], fallback: CommunityRole) =>
    RANK[myRole] >= RANK[settings?.permissions[action] ?? fallback];
  const canCreateLink = allowed('createLink', 'MODERATOR');
  const canApprove = allowed('approveRequests', 'MODERATOR');
  const approval = settings?.joinPolicy === 'APPROVAL';

  const toggleApproval = async (on: boolean) => {
    try {
      setSettings(
        await api<InviteSettings>(`/communities/${id}/invite-settings`, {
          method: 'PATCH',
          body: { joinPolicy: on ? 'APPROVAL' : 'OPEN' },
        }),
      );
    } catch (e) {
      Alert.alert('Oups', (e as Error).message);
    }
  };
  // Les salons vocaux ne marchent que sur le site pour l'instant : on n'affiche ici que les salons écrits
  const textOnly = (list: Channel[]) => list.filter((c) => c.type === 'TEXT');
  const sections = [
    { id: 'none', name: 'Salons', channels: textOnly(community.channels) },
    ...community.categories.map((c) => ({ ...c, channels: textOnly(c.channels) })),
  ].filter((s) => s.channels.length > 0);
  const onlineCount = community.members.filter((m) => isOnline(m.user.id)).length;
  const shownMembers = showAllMembers ? members : members.slice(0, MEMBERS_PREVIEW);

  const confirm = (title: string, message: string, label: string, action: () => Promise<void>) =>
    Alert.alert(title, message, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: label,
        style: 'destructive',
        onPress: async () => {
          try {
            await action();
          } catch (e) {
            Alert.alert('Oups', (e as Error).message);
          }
        },
      },
    ]);

  const leave = () =>
    confirm('Quitter la communauté ?', `Tu ne verras plus les salons de « ${community.name} ».`, 'Quitter', async () => {
      await api(`/communities/${id}/leave`, { method: 'POST' });
      router.back();
    });

  const remove = () =>
    confirm(
      'Supprimer la communauté ?',
      `« ${community.name} », ses salons et tous leurs messages seront supprimés pour tout le monde. C'est définitif.`,
      'Supprimer',
      async () => {
        await api(`/communities/${id}`, { method: 'DELETE' });
        router.back();
      },
    );

  const deleteChannel = (channel: Channel) =>
    confirm(`Supprimer « ${channel.name} » ?`, 'Le salon et ses messages seront supprimés pour tout le monde.', 'Supprimer', async () => {
      setCommunity(await api<CommunityDetail>(`/communities/${id}/channels/${channel.id}`, { method: 'DELETE' }));
    });

  const openMember = (m: Member) => {
    if (m.user.id === myId) return;
    setSelected(m);
    setSheet('member');
  };

  return (
    <>
      <Stack.Screen options={{ title: community.name }} />
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={async () => {
              setRefreshing(true);
              await load();
              setRefreshing(false);
            }}
            tintColor={Colors.primary}
          />
        }
      >
        <View style={styles.hero}>
          <Avatar name={community.name} image={community.image} size={96} />
          <Text style={styles.title}>{community.name}</Text>
          {!!community.description && <Text style={styles.description}>{community.description}</Text>}
          <View style={styles.metaRow}>
            <Text style={styles.meta}>{plural(community.members.length, 'membre', 'membres')}</Text>
            <View style={styles.dot} />
            <View style={styles.onlineDot} />
            <Text style={styles.meta}>{onlineCount} en ligne</Text>
          </View>
        </View>

        <View style={styles.actions}>
          {(allowed('invite', 'MEMBER') || canCreateLink) && (
            <PillAction icon="person-add-outline" label="Inviter" onPress={() => setSheet('invite')} />
          )}
          {canAdmin(myRole) && <PillAction icon="pencil" label="Modifier" onPress={() => setSheet('edit')} />}
        </View>

        {sections.length === 0 && !canManage(myRole) && (
          <Text style={styles.emptyNote}>Aucun salon écrit pour l&apos;instant.</Text>
        )}

        {sections.map((section, si) => (
          <View key={section.id} style={styles.section}>
            <GroupTitle>{section.name}</GroupTitle>
            <View style={communityStyles.card}>
              {section.channels.map((c, i) => (
                <ChannelRow
                  key={c.id}
                  channel={c}
                  last={i === section.channels.length - 1 && !(si === 0 && canManage(myRole))}
                  onLongPress={canManage(myRole) ? () => deleteChannel(c) : undefined}
                />
              ))}
              {si === 0 && canManage(myRole) && <NewChannelRow onPress={() => setSheet('channel')} />}
            </View>
          </View>
        ))}
        {sections.length === 0 && canManage(myRole) && (
          <View style={styles.section}>
            <GroupTitle>Salons</GroupTitle>
            <View style={communityStyles.card}>
              <NewChannelRow onPress={() => setSheet('channel')} />
            </View>
          </View>
        )}
        {canManage(myRole) && sections.length > 0 && (
          <Text style={styles.hint}>Appuie longtemps sur un salon pour le supprimer.</Text>
        )}

        <View style={styles.section}>
          <GroupTitle>Membres · {community.members.length}</GroupTitle>
          <View style={communityStyles.card}>
            {shownMembers.map((m, i) => {
              const me = m.user.id === myId;
              const last = i === shownMembers.length - 1 && (showAllMembers || members.length <= MEMBERS_PREVIEW);
              return (
                <Pressable
                  key={m.id}
                  onPress={() => openMember(m)}
                  disabled={me}
                  style={({ pressed }) => [communityStyles.row, pressed && { backgroundColor: Colors.hover }]}
                >
                  <Avatar user={m.user} size={40} online={isOnline(m.user.id)} />
                  <View style={[communityStyles.rowBody, !last && communityStyles.rowBorder]}>
                    <Text style={styles.memberName} numberOfLines={1}>
                      {displayName(m.user)}
                      {me && <Text style={{ color: Colors.faint }}> (toi)</Text>}
                    </Text>
                    {m.role !== 'MEMBER' && (
                      <View style={styles.roleTag}>
                        <Text style={styles.roleText}>{ROLE_LABELS[m.role]}</Text>
                      </View>
                    )}
                  </View>
                </Pressable>
              );
            })}
            {members.length > MEMBERS_PREVIEW && (
              <Pressable
                onPress={() => setShowAllMembers((v) => !v)}
                style={({ pressed }) => [styles.moreRow, pressed && { backgroundColor: Colors.hover }]}
              >
                <Text style={styles.moreText}>
                  {showAllMembers ? 'Afficher moins' : `Voir les ${community.members.length} membres`}
                </Text>
                <Icon name={showAllMembers ? 'chevron-up' : 'chevron-down'} size={18} color={Colors.primary} />
              </Pressable>
            )}
          </View>
        </View>

        {(canAdmin(myRole) || (canApprove && (approval || requests.length > 0))) && (
          <View style={styles.section}>
            <GroupTitle>Adhésion</GroupTitle>
            <View style={communityStyles.card}>
              {canAdmin(myRole) && settings && (
                <View style={communityStyles.row}>
                  <Icon name="shield-checkmark-outline" size={22} color={Colors.text} />
                  <View style={[communityStyles.rowBody, styles.switchBody, canApprove && communityStyles.rowBorder]}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.rowLabel}>Valider les nouveaux membres</Text>
                      <Text style={styles.rowSub}>
                        {approval ? 'Un lien envoie une demande, à accepter ici.' : 'Un lien valide suffit pour entrer.'}
                      </Text>
                    </View>
                    <Switch
                      value={approval}
                      onValueChange={toggleApproval}
                      trackColor={{ true: Colors.primary, false: Colors.border2 }}
                      thumbColor={Colors.white}
                    />
                  </View>
                </View>
              )}
              {canApprove && (
                <Pressable
                  onPress={() => setSheet('requests')}
                  style={({ pressed }) => [communityStyles.row, pressed && { backgroundColor: Colors.hover }]}
                >
                  <Icon name="person-add-outline" size={22} color={Colors.text} />
                  <View style={[communityStyles.rowBody, styles.switchBody]}>
                    <Text style={styles.rowLabel}>Demandes d&apos;adhésion</Text>
                    {requests.length > 0 ? <Badge count={requests.length} /> : <Text style={styles.rowSub}>Aucune</Text>}
                    <Icon name="chevron-forward" size={18} color={Colors.faint} />
                  </View>
                </Pressable>
              )}
            </View>
          </View>
        )}

        <SettingsCard>
          {myRole === 'OWNER' ? (
            <SettingsRow icon="trash-outline" label="Supprimer la communauté" danger onPress={remove} last />
          ) : (
            <SettingsRow icon="exit-outline" label="Quitter la communauté" danger onPress={leave} last />
          )}
        </SettingsCard>
      </ScrollView>

      <InviteSheet
        visible={sheet === 'invite'}
        community={community}
        canCreateLink={canCreateLink}
        onClose={() => setSheet(null)}
      />
      <RequestsSheet
        visible={sheet === 'requests'}
        communityId={community.id}
        requests={requests}
        onClose={() => setSheet(null)}
        onChanged={load}
      />
      <EditSheet
        visible={sheet === 'edit'}
        community={community}
        onClose={() => setSheet(null)}
        onSaved={(d) => {
          setCommunity(d);
          setSheet(null);
        }}
      />
      <NewChannelSheet
        visible={sheet === 'channel'}
        communityId={community.id}
        onClose={() => setSheet(null)}
        onCreated={(d) => {
          setCommunity(d);
          setSheet(null);
        }}
      />
      <MemberSheet
        visible={sheet === 'member'}
        member={selected}
        myRole={myRole}
        communityId={community.id}
        onClose={() => setSheet(null)}
        onChanged={async () => {
          setSheet(null);
          await load();
        }}
        confirm={confirm}
      />
    </>
  );
}

function NewChannelRow({ onPress }: { onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [communityStyles.row, pressed && { backgroundColor: Colors.hover }]}>
      <View style={[styles.hash, { backgroundColor: Colors.primarySoft }]}>
        <Icon name="add" size={20} color={Colors.primary} />
      </View>
      <View style={[communityStyles.rowBody, styles.channelBody]}>
        <Text style={[styles.channelName, { color: Colors.primary }]}>Nouveau salon</Text>
      </View>
    </Pressable>
  );
}

/** Inviter : amis qui ne sont pas encore membres, et lien à partager quand on y a droit. */
function InviteSheet({
  visible,
  community,
  canCreateLink,
  onClose,
}: {
  visible: boolean;
  community: CommunityDetail;
  canCreateLink: boolean;
  onClose: () => void;
}) {
  const [friends, setFriends] = useState<ChatUser[] | null>(null);
  const [sent, setSent] = useState<Record<string, 'sending' | 'sent'>>({});
  const [error, setError] = useState('');

  const memberIds = useMemo(() => new Set(community.members.map((m) => m.user.id)), [community]);

  const onShow = () => {
    setError('');
    setSent({});
    api<ChatUser[]>('/friends')
      .then(setFriends)
      .catch(() => setFriends([]));
  };

  const invite = async (user: ChatUser) => {
    setError('');
    setSent((s) => ({ ...s, [user.id]: 'sending' }));
    try {
      await api(`/communities/${community.id}/invitations`, { body: { userIds: [user.id] } });
      setSent((s) => ({ ...s, [user.id]: 'sent' }));
    } catch (e) {
      setSent((s) => {
        const next = { ...s };
        delete next[user.id];
        return next;
      });
      setError((e as Error).message);
    }
  };

  const candidates = (friends ?? []).filter((f) => !memberIds.has(f.id));

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      onShow={onShow}
      title={canCreateLink ? 'Inviter' : 'Inviter des amis'}
      subtitle={
        canCreateLink
          ? 'Partage un lien, ou invite directement tes amis.'
          : `Ils recevront une invitation à rejoindre « ${community.name} ».`
      }
    >
      {canCreateLink && <LinkCreator communityId={community.id} communityName={community.name} />}
      <GroupTitle>Mes amis</GroupTitle>
      {friends === null ? (
        <Loading />
      ) : candidates.length === 0 ? (
        <Text style={styles.emptyNote}>
          {friends.length === 0 ? "Tu n'as pas encore d'amis sur Saturn." : 'Tous tes amis font déjà partie de la communauté.'}
        </Text>
      ) : (
        <ScrollView style={{ maxHeight: 360 }} contentContainerStyle={{ flexGrow: 0 }}>
          <View style={communityStyles.card}>
            {candidates.map((f, i) => {
              const state = sent[f.id];
              return (
                <View key={f.id} style={communityStyles.row}>
                  <Avatar user={f} size={40} />
                  <View style={[communityStyles.rowBody, i < candidates.length - 1 && communityStyles.rowBorder]}>
                    <Text style={styles.memberName} numberOfLines={1}>
                      {displayName(f)}
                    </Text>
                    {state === 'sent' ? (
                      <View style={styles.sentTag}>
                        <Icon name="checkmark" size={15} color={Colors.success} />
                        <Text style={styles.sentText}>Invité</Text>
                      </View>
                    ) : (
                      <Button title="Inviter" small variant="secondary" loading={state === 'sending'} onPress={() => invite(f)} />
                    )}
                  </View>
                </View>
              );
            })}
          </View>
        </ScrollView>
      )}
      <ErrorText>{error}</ErrorText>
    </Sheet>
  );
}

const DURATIONS: { label: string; hours: number | null }[] = [
  { label: '24 h', hours: 24 },
  { label: '7 jours', hours: 24 * 7 },
  { label: 'Sans limite', hours: null },
];
const USES: { label: string; value: number | null }[] = [
  { label: 'Illimité', value: null },
  { label: '1 personne', value: 1 },
  { label: '10', value: 10 },
];

/** Crée un lien d'invitation (durée et nombre d'usages au choix), puis le partage. */
function LinkCreator({ communityId, communityName }: { communityId: string; communityName: string }) {
  const [hours, setHours] = useState<number | null>(24 * 7);
  const [uses, setUses] = useState<number | null>(null);
  const [link, setLink] = useState<{ token: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');

  const create = async () => {
    setBusy(true);
    setError('');
    try {
      const created = await api<{ token: string }>(`/communities/${communityId}/invite-links`, {
        body: { expiresInHours: hours, maxUses: uses },
      });
      setLink(created);
      await Share.share({ message: inviteMessage(communityName, created.token) });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (link) {
    return (
      <View style={styles.linkBox}>
        <Text style={styles.linkLabel}>Code d&apos;invitation</Text>
        <Text style={styles.linkCode} selectable>
          {link.token}
        </Text>
        <View style={styles.linkActions}>
          <PillAction
            icon={copied ? 'checkmark' : 'copy-outline'}
            label={copied ? 'Copié' : 'Copier'}
            onPress={async () => {
              await Clipboard.setStringAsync(link.token);
              setCopied(true);
            }}
          />
          <PillAction
            icon="share-outline"
            label="Partager"
            primary
            onPress={() => Share.share({ message: inviteMessage(communityName, link.token) })}
          />
        </View>
      </View>
    );
  }

  return (
    <View style={styles.linkBox}>
      <Text style={styles.linkLabel}>Lien d&apos;invitation</Text>
      <Chips options={DURATIONS.map((d) => ({ label: d.label, active: hours === d.hours, onPress: () => setHours(d.hours) }))} title="Valable" />
      <Chips options={USES.map((u) => ({ label: u.label, active: uses === u.value, onPress: () => setUses(u.value) }))} title="Utilisations" />
      <ErrorText>{error}</ErrorText>
      <Button title="Créer et partager le lien" icon="link-outline" loading={busy} onPress={create} />
    </View>
  );
}

function Chips({ title, options }: { title: string; options: { label: string; active: boolean; onPress: () => void }[] }) {
  return (
    <View style={styles.chipsRow}>
      <Text style={styles.chipsTitle}>{title}</Text>
      <View style={styles.chips}>
        {options.map((o) => (
          <Pressable
            key={o.label}
            onPress={o.onPress}
            style={[styles.chip, o.active && styles.chipActive]}
            accessibilityState={{ selected: o.active }}
          >
            <Text style={[styles.chipText, o.active && styles.chipTextActive]}>{o.label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

/** Demandes d'adhésion en attente : accepter ou refuser. */
function RequestsSheet({
  visible,
  communityId,
  requests,
  onClose,
  onChanged,
}: {
  visible: boolean;
  communityId: string;
  requests: JoinRequest[];
  onClose: () => void;
  onChanged: () => Promise<void>;
}) {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');

  const respond = async (r: JoinRequest, approve: boolean) => {
    setBusy(r.id);
    setError('');
    try {
      await api(`/communities/${communityId}/join-requests/${r.id}/${approve ? 'approve' : 'reject'}`, { method: 'POST' });
      await onChanged();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      onShow={() => setError('')}
      title="Demandes d'adhésion"
      subtitle={requests.length ? `${plural(requests.length, 'personne attend', 'personnes attendent')} ta réponse.` : undefined}
    >
      {requests.length === 0 ? (
        <Text style={styles.emptyNote}>Aucune demande en attente.</Text>
      ) : (
        <ScrollView style={{ maxHeight: 420 }}>
          <View style={communityStyles.card}>
            {requests.map((r, i) => (
              <View key={r.id} style={[styles.request, i < requests.length - 1 && communityStyles.rowBorder]}>
                <View style={styles.requestHead}>
                  <Avatar user={r.user} size={44} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.memberName} numberOfLines={1}>
                      {displayName(r.user)}
                    </Text>
                    {!!r.mutualFriendsCount && (
                      <Text style={styles.rowSub}>{plural(r.mutualFriendsCount, 'ami en commun', 'amis en commun')} ici</Text>
                    )}
                  </View>
                </View>
                {!!r.message && <Text style={styles.requestMessage}>« {r.message} »</Text>}
                <View style={styles.linkActions}>
                  <PillAction icon="close" label="Refuser" onPress={() => busy || respond(r, false)} />
                  <PillAction icon="checkmark" label="Accepter" primary onPress={() => busy || respond(r, true)} />
                </View>
              </View>
            ))}
          </View>
        </ScrollView>
      )}
      <ErrorText>{error}</ErrorText>
    </Sheet>
  );
}

/** Nom et description (admins). */
function EditSheet({
  visible,
  community,
  onClose,
  onSaved,
}: {
  visible: boolean;
  community: CommunityDetail;
  onClose: () => void;
  onSaved: (d: CommunityDetail) => void;
}) {
  const [name, setName] = useState(community.name);
  const [description, setDescription] = useState(community.description ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const changed = name.trim() !== community.name || description.trim() !== (community.description ?? '');

  const save = async () => {
    if (!name.trim()) {
      setError('Donne un nom à la communauté.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await api(`/communities/${community.id}`, {
        method: 'PATCH',
        body: { name: name.trim(), description: description.trim() || null },
      });
      onSaved(await api<CommunityDetail>(`/communities/${community.id}`));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Modifier la communauté"
      onShow={() => {
        setName(community.name);
        setDescription(community.description ?? '');
        setError('');
      }}
    >
      <TextField label="Nom" value={name} onChangeText={setName} maxLength={100} />
      <TextField
        label="Description"
        value={description}
        onChangeText={setDescription}
        placeholder="De quoi on parle ici ?"
        maxLength={300}
        multiline
        style={{ minHeight: 80, paddingTop: 12, textAlignVertical: 'top' }}
      />
      <ErrorText>{error}</ErrorText>
      <Button title="Mettre à jour" loading={saving} disabled={!changed} onPress={save} />
    </Sheet>
  );
}

function NewChannelSheet({
  visible,
  communityId,
  onClose,
  onCreated,
}: {
  visible: boolean;
  communityId: string;
  onClose: () => void;
  onCreated: (d: CommunityDetail) => void;
}) {
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const create = async () => {
    if (!name.trim()) {
      setError('Donne un nom au salon.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      onCreated(await api<CommunityDetail>(`/communities/${communityId}/channels`, { body: { name: name.trim(), type: 'TEXT' } }));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      title="Nouveau salon"
      subtitle="Un salon écrit, visible par tous les membres."
      onShow={() => {
        setName('');
        setError('');
      }}
    >
      <TextField
        label="Nom du salon"
        value={name}
        onChangeText={setName}
        placeholder="ex. annonces"
        autoCapitalize="none"
        autoFocus
        maxLength={100}
        onSubmitEditing={create}
      />
      <ErrorText>{error}</ErrorText>
      <Button title="Créer le salon" loading={saving} onPress={create} />
    </Sheet>
  );
}

/** Actions sur un membre : message privé, rôle, exclusion (selon ses droits). */
function MemberSheet({
  visible,
  member,
  myRole,
  communityId,
  onClose,
  onChanged,
  confirm,
}: {
  visible: boolean;
  member: Member | null;
  myRole: CommunityRole;
  communityId: string;
  onClose: () => void;
  onChanged: () => Promise<void>;
  confirm: (title: string, message: string, label: string, action: () => Promise<void>) => void;
}) {
  if (!member) return null;
  const above = RANK[myRole] > RANK[member.role];
  const name = displayName(member.user);

  const message = async () => {
    try {
      const conv = await api<Conversation>('/conversations/dm', { body: { userId: member.user.id } });
      onClose();
      router.push({ pathname: '/chat/[id]', params: { id: conv.id } });
    } catch (e) {
      Alert.alert('Oups', (e as Error).message);
    }
  };

  const setRole = async (role: CommunityRole) => {
    if (role === member.role) return;
    try {
      await api(`/communities/${communityId}/members/${member.user.id}/role`, { method: 'PATCH', body: { role } });
      await onChanged();
    } catch (e) {
      Alert.alert('Oups', (e as Error).message);
    }
  };

  const kick = () => {
    onClose();
    confirm(`Exclure ${name} ?`, 'Ce membre quitte la communauté. Il pourra revenir avec une nouvelle invitation.', 'Exclure', async () => {
      await api(`/communities/${communityId}/members/${member.user.id}`, { method: 'DELETE' });
      await onChanged();
    });
  };

  const roleActions: SheetAction[] =
    above && canAdmin(myRole)
      ? (['ADMIN', 'MODERATOR', 'MEMBER'] as CommunityRole[])
          .filter((r) => myRole === 'OWNER' || RANK[r] < RANK[myRole])
          .map((r) => ({
            icon: r === 'ADMIN' ? 'shield-checkmark-outline' : r === 'MODERATOR' ? 'shield-half-outline' : 'person-outline',
            label: ROLE_LABELS[r],
            checked: member.role === r,
            onPress: () => setRole(r),
          }))
      : [];

  return (
    <Sheet visible={visible} onClose={onClose}>
      <View style={styles.memberHead}>
        <Avatar user={member.user} size={56} />
        <View style={{ flex: 1 }}>
          <Text style={styles.memberHeadName} numberOfLines={1}>
            {name}
          </Text>
          <Text style={styles.memberHeadRole}>{ROLE_LABELS[member.role]}</Text>
        </View>
      </View>
      <ActionList actions={[{ icon: 'chatbubble-outline', label: 'Envoyer un message', onPress: message }]} />
      {roleActions.length > 0 && (
        <View style={{ gap: 8 }}>
          <GroupTitle>Rôle</GroupTitle>
          <ActionList actions={roleActions} />
        </View>
      )}
      {above && canManage(myRole) && (
        <ActionList actions={[{ icon: 'person-remove-outline', label: 'Exclure de la communauté', danger: true, onPress: kick }]} />
      )}
    </Sheet>
  );
}

const styles = themedStyles(() => ({
  container: { padding: 16, paddingBottom: 40, gap: 18 },
  hero: { alignItems: 'center', paddingTop: 8, gap: 6 },
  title: { fontSize: 24, fontFamily: Fonts.headingBold, color: Colors.text, textAlign: 'center', marginTop: 6 },
  description: { fontSize: 15, fontFamily: Fonts.regular, color: Colors.muted, textAlign: 'center', lineHeight: 21, paddingHorizontal: 12 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  meta: { fontSize: 14, fontFamily: Fonts.regular, color: Colors.faint },
  dot: { width: 3, height: 3, borderRadius: 2, backgroundColor: Colors.faint },
  onlineDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.online },
  actions: { flexDirection: 'row', gap: 12 },
  section: { gap: 8 },
  hash: {
    width: 34,
    height: 34,
    borderRadius: Radius.md,
    backgroundColor: Colors.hover,
    alignItems: 'center',
    justifyContent: 'center',
  },
  hashText: { fontSize: 18, fontFamily: Fonts.bold, color: Colors.muted },
  channelBody: { paddingVertical: 14 },
  channelName: { flex: 1, fontSize: 16, fontFamily: Fonts.semibold, color: Colors.text },
  hint: { fontSize: 12, fontFamily: Fonts.regular, color: Colors.faint, textAlign: 'center', marginTop: -8 },
  emptyNote: { fontSize: 14, fontFamily: Fonts.regular, color: Colors.faint, textAlign: 'center', paddingVertical: 8 },
  memberName: { flex: 1, fontSize: 16, fontFamily: Fonts.regular, color: Colors.text },
  roleTag: { backgroundColor: Colors.primarySoft, borderRadius: Radius.full, paddingHorizontal: 10, paddingVertical: 3 },
  roleText: { fontSize: 12, fontFamily: Fonts.bold, color: Colors.primary },
  moreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border2,
  },
  moreText: { fontSize: 15, fontFamily: Fonts.bold, color: Colors.primary },
  sentTag: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  sentText: { fontSize: 14, fontFamily: Fonts.bold, color: Colors.success },
  memberHead: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  switchBody: { paddingVertical: 14 },
  rowLabel: { flex: 1, fontSize: 16, fontFamily: Fonts.regular, color: Colors.text },
  rowSub: { fontSize: 13, fontFamily: Fonts.regular, color: Colors.faint },
  linkBox: {
    gap: 12,
    padding: 16,
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border2,
  },
  linkLabel: { fontSize: 13, fontFamily: Fonts.bold, color: Colors.faint, letterSpacing: 0.4, textTransform: 'uppercase' },
  linkCode: { fontSize: 20, fontFamily: Fonts.headingBold, color: Colors.text, letterSpacing: 1, textAlign: 'center', paddingVertical: 4 },
  linkActions: { flexDirection: 'row', gap: 10 },
  chipsRow: { gap: 6 },
  chipsTitle: { fontSize: 14, fontFamily: Fonts.regular, color: Colors.muted },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 14, paddingVertical: 8, borderRadius: Radius.full, backgroundColor: Colors.hover },
  chipActive: { backgroundColor: Colors.primarySoft },
  chipText: { fontSize: 14, fontFamily: Fonts.semibold, color: Colors.muted },
  chipTextActive: { color: Colors.primary },
  request: { padding: 14, gap: 10 },
  requestHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  requestMessage: { fontSize: 15, fontFamily: Fonts.italic, color: Colors.text },
  memberHeadName: { fontSize: 20, fontFamily: Fonts.headingBold, color: Colors.text },
  memberHeadRole: { fontSize: 14, fontFamily: Fonts.regular, color: Colors.muted },
}));
