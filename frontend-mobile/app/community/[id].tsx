import { useCallback, useMemo, useState } from 'react';
import { Alert, Pressable, RefreshControl, ScrollView, Share, StyleSheet, Switch, Text, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Icon } from '@/components/ui/icon';
import { Avatar } from '@/components/ui/avatar';
import { ActionList, GroupTitle, PillAction, Sheet, communityStyles, type SheetAction } from '@/components/community/community-ui';
import { SettingsCard, SettingsRow } from '@/components/ui/settings';
import { Badge, Button, EmptyState, ErrorText, Loading, TextField } from '@/components/ui';
import { Colors, Fonts, Radius, themedStyles } from '@/constants/theme';
import { ReportSheet, type ReportTargetRef } from '@/components/community/report-sheet';
import { REASON_LABEL, formatInviteCode, type ReportRow } from '@/lib/reports';
import { api } from '@/lib/api';
import { authClient } from '@/lib/auth-client';
import { inviteMessage } from '@/lib/community-links';
import { displayName } from '@/lib/format';
import type { Channel, ChatUser, CommunityDetail, CommunityPermission, CommunityRole, Conversation } from '@/lib/types';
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
const canAdmin = (r: CommunityRole) => RANK[r] >= RANK.ADMIN;

/** Rôle minimal par défaut (si le serveur ne renvoie pas encore les droits). */
const DEFAULT_MIN: Record<CommunityPermission, CommunityRole> = {
  invite: 'MEMBER', createLink: 'MODERATOR', manageLinks: 'ADMIN', approveRequests: 'MODERATOR',
  kick: 'MODERATOR', ban: 'ADMIN', promote: 'ADMIN', manageChannels: 'MODERATOR', mute: 'MODERATOR', reviewReports: 'MODERATOR',
};
function can(c: CommunityDetail, action: CommunityPermission) {
  const v = c.myPermissions?.[action];
  return typeof v === 'boolean' ? v : RANK[c.myRole] >= RANK[DEFAULT_MIN[action]];
}
const isMuted = (m?: { mutedUntil?: string | null }) => !!m?.mutedUntil && new Date(m.mutedUntil) > new Date();
function shortDate(d: string) {
  return new Date(d).toLocaleString('fr-FR', { weekday: 'short', hour: '2-digit', minute: '2-digit' });
}

/** Nombre de membres affichés avant « Voir tout ». */
const MEMBERS_PREVIEW = 8;

function plural(n: number, one: string, many: string) {
  return `${n} ${n > 1 ? many : one}`;
}

function ChannelRow({
  channel,
  last,
  onLongPress,
  extra,
}: {
  channel: Channel;
  last: boolean;
  onLongPress?: () => void;
  /** Rôle, sourdine et communauté : le salon sait qui peut y écrire */
  extra?: Record<string, string>;
}) {
  return (
    <Pressable
      onPress={() => {
        if (!channel.conversationId) return;
        router.push({
          pathname: '/chat/[id]',
          params: {
            id: channel.conversationId,
            title: channel.name,
            channel: '1',
            ...(channel.announcement ? { announcement: '1' } : {}),
            ...(channel.topic ? { topic: channel.topic } : {}),
            ...extra,
          },
        });
      }}
      onLongPress={onLongPress}
      delayLongPress={350}
      style={({ pressed }) => [communityStyles.row, pressed && { backgroundColor: Colors.hover }]}
      accessibilityRole="button"
      accessibilityHint={onLongPress ? 'Appui long pour modifier le salon' : undefined}
    >
      <View style={[styles.hash, channel.announcement && { backgroundColor: Colors.primarySoft }]}>
        {channel.announcement ? (
          <Icon name="megaphone-outline" size={18} color={Colors.primaryText} />
        ) : (
          <Text style={styles.hashText}>#</Text>
        )}
      </View>
      <View style={[communityStyles.rowBody, styles.channelBody, !last && communityStyles.rowBorder]}>
        <View style={{ flex: 1 }}>
          <Text style={styles.channelName} numberOfLines={1}>
            {channel.name}
          </Text>
          {(!!channel.topic || channel.announcement) && (
            <Text style={styles.rowSub} numberOfLines={1}>
              {channel.topic || 'Seule l’équipe écrit ici'}
            </Text>
          )}
        </View>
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
  const [sheet, setSheet] = useState<null | 'invite' | 'edit' | 'channel' | 'member' | 'requests' | 'reports' | 'links' | 'bans'>(null);
  const [editingChannel, setEditingChannel] = useState<Channel | null>(null);
  const [report, setReport] = useState<null | { target: ReportTargetRef; followUp?: { label: string; run: () => Promise<void> } }>(null);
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
      setRequests(
        can(detail, 'approveRequests')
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
  const canCreateLink = can(community, 'createLink');
  const canApprove = can(community, 'approveRequests');
  const canChannels = can(community, 'manageChannels');
  const canReports = can(community, 'reviewReports');
  const isStaff = myRole !== 'MEMBER';
  const me = community.members.find((m) => m.user.id === myId);
  const rules = (community.rules ?? '').split('\n').map((r) => r.trim()).filter(Boolean);
  const textCount = [...community.channels, ...community.categories.flatMap((c) => c.channels)].filter((c) => c.type === 'TEXT').length;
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
  const editChannel = (channel: Channel | null) => {
    setEditingChannel(channel);
    setSheet('channel');
  };
  const reportCommunity = () =>
    setReport({
      target: { type: 'COMMUNITY', label: 'cette communauté', communityId: community.id },
      followUp:
        myRole !== 'OWNER'
          ? {
              label: 'Quitter la communauté',
              run: async () => {
                await api(`/communities/${id}/leave`, { method: 'POST' });
                router.back();
              },
            }
          : undefined,
    });

  const openMember = (m: Member) => {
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
          <View style={styles.myRole}>
            <Icon name={myRole === 'OWNER' ? 'crown-outline' : isStaff ? 'shield-checkmark-outline' : 'person-outline'} size={14} color={Colors.primaryText} />
            <Text style={styles.myRoleText}>{ROLE_LABELS[myRole]}</Text>
          </View>
        </View>

        <View style={styles.actions}>
          {(can(community, 'invite') || canCreateLink) && (
            <PillAction icon="person-add-outline" label="Inviter" primary onPress={() => setSheet('invite')} />
          )}
          {canAdmin(myRole) && <PillAction icon="pencil" label="Modifier" onPress={() => setSheet('edit')} />}
        </View>

        {isMuted(me) && (
          <View style={styles.notice}>
            <Icon name="notifications-off-outline" size={18} color="#B45309" />
            <Text style={styles.noticeText}>L’équipe t’a rendu muet jusqu’à {shortDate(me!.mutedUntil!)}. Tu peux lire, mais pas écrire.</Text>
          </View>
        )}

        {isStaff && ((community.pendingRequests ?? 0) > 0 || (community.openReports ?? 0) > 0) && (
          <View style={styles.section}>
            <GroupTitle>À traiter</GroupTitle>
            <View style={communityStyles.card}>
              {(community.pendingRequests ?? 0) > 0 && canApprove && (
                <ToolRow icon="person-add-outline" label="Demandes d’adhésion" count={community.pendingRequests} onPress={() => setSheet('requests')} last={!(community.openReports ?? 0)} />
              )}
              {(community.openReports ?? 0) > 0 && canReports && (
                <ToolRow icon="flag-outline" label="Signalements à examiner" count={community.openReports} danger onPress={() => setSheet('reports')} last />
              )}
            </View>
          </View>
        )}

        <View style={styles.stats}>
          <Stat value={String(community.members.length)} label="Membres" />
          <Stat value={String(textCount)} label="Salons" />
          <Stat value={community.createdAt ? String(new Date(community.createdAt).getFullYear()) : '—'} label="Depuis" />
        </View>

        {(rules.length > 0 || canAdmin(myRole)) && (
          <View style={styles.section}>
            <GroupTitle>Règles</GroupTitle>
            {rules.length > 0 ? (
              <View style={communityStyles.card}>
                {rules.map((r, i) => (
                  <View key={i} style={[styles.rule, i < rules.length - 1 && communityStyles.rowBorder]}>
                    <View style={styles.ruleNum}>
                      <Text style={styles.ruleNumText}>{i + 1}</Text>
                    </View>
                    <Text style={styles.ruleText}>{r}</Text>
                  </View>
                ))}
              </View>
            ) : (
              <Pressable onPress={() => setSheet('edit')} style={styles.emptyRules}>
                <Text style={styles.rowSub}>Pas encore de règles. Touche ici pour en ajouter.</Text>
              </Pressable>
            )}
          </View>
        )}

        {sections.length === 0 && !canChannels && (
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
                  last={i === section.channels.length - 1 && !(si === 0 && canChannels)}
                  onLongPress={canChannels ? () => editChannel(c) : undefined}
                  extra={{ role: myRole, communityId: community.id, ...(isMuted(me) ? { mutedUntil: me!.mutedUntil! } : {}) }}
                />
              ))}
              {si === 0 && canChannels && <NewChannelRow onPress={() => editChannel(null)} />}
            </View>
          </View>
        ))}
        {sections.length === 0 && canChannels && (
          <View style={styles.section}>
            <GroupTitle>Salons</GroupTitle>
            <View style={communityStyles.card}>
              <NewChannelRow onPress={() => editChannel(null)} />
            </View>
          </View>
        )}
        {canChannels && sections.length > 0 && (
          <Text style={styles.hint}>Appuie longtemps sur un salon pour le modifier.</Text>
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
                  style={({ pressed }) => [communityStyles.row, pressed && { backgroundColor: Colors.hover }]}
                >
                  <Avatar user={m.user} size={40} online={isOnline(m.user.id)} />
                  <View style={[communityStyles.rowBody, !last && communityStyles.rowBorder]}>
                    <Text style={styles.memberName} numberOfLines={1}>
                      {displayName(m.user)}
                      {me && <Text style={{ color: Colors.faint }}> (toi)</Text>}
                    </Text>
                    {isMuted(m) && <Icon name="notifications-off-outline" size={16} color="#F59E0B" />}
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
                <Icon name={showAllMembers ? 'chevron-up' : 'chevron-down'} size={18} color={Colors.primaryText} />
              </Pressable>
            )}
          </View>
        </View>

        {(canCreateLink || canReports || can(community, 'ban')) && (
          <View style={styles.section}>
            <GroupTitle>Gestion</GroupTitle>
            <View style={communityStyles.card}>
              {canCreateLink && <ToolRow icon="key-outline" label="Codes d’invitation" onPress={() => setSheet('links')} last={!canReports && !can(community, 'ban')} />}
              {canReports && (
                <ToolRow icon="flag-outline" label="Signalements" count={community.openReports} danger onPress={() => setSheet('reports')} last={!can(community, 'ban')} />
              )}
              {can(community, 'ban') && <ToolRow icon="ban-outline" label="Membres bannis" onPress={() => setSheet('bans')} last />}
            </View>
          </View>
        )}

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
          <SettingsRow icon="flag-outline" label="Signaler la communauté" danger onPress={reportCommunity} />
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
      <ChannelSheet
        visible={sheet === 'channel'}
        communityId={community.id}
        channel={editingChannel}
        onClose={() => setSheet(null)}
        onSaved={(d) => {
          setCommunity(d);
          setSheet(null);
        }}
        onDelete={(c) => {
          setSheet(null);
          deleteChannel(c);
        }}
      />
      <MemberSheet
        visible={sheet === 'member'}
        member={selected}
        community={community}
        myId={myId}
        onClose={() => setSheet(null)}
        onChanged={async () => {
          setSheet(null);
          await load();
        }}
        onReport={(m) => {
          setSheet(null);
          setReport({ target: { type: 'USER', label: displayName(m.user), userId: m.user.id, communityId: community.id } });
        }}
        confirm={confirm}
      />
      <ReportsSheet
        visible={sheet === 'reports'}
        community={community}
        onClose={() => setSheet(null)}
        onChanged={load}
        onOpenMember={(userId) => {
          const m = community.members.find((x) => x.user.id === userId);
          if (m) {
            setSelected(m);
            setSheet('member');
          }
        }}
      />
      <LinksSheet visible={sheet === 'links'} community={community} onClose={() => setSheet(null)} />
      <BansSheet visible={sheet === 'bans'} communityId={community.id} onClose={() => setSheet(null)} />
      <ReportSheet target={report?.target ?? null} followUp={report?.followUp} onClose={() => setReport(null)} />
    </>
  );
}

function NewChannelRow({ onPress }: { onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [communityStyles.row, pressed && { backgroundColor: Colors.hover }]}>
      <View style={[styles.hash, { backgroundColor: Colors.primarySoft }]}>
        <Icon name="add" size={20} color={Colors.primaryText} />
      </View>
      <View style={[communityStyles.rowBody, styles.channelBody]}>
        <Text style={[styles.channelName, { color: Colors.primaryText }]}>Nouveau salon</Text>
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
  const [link, setLink] = useState<{ token: string; code?: string | null } | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');

  const create = async () => {
    setBusy(true);
    setError('');
    try {
      const created = await api<{ token: string; code?: string | null }>(`/communities/${communityId}/invite-links`, {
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
          {formatInviteCode(link.code) || link.token}
        </Text>
        <View style={styles.linkActions}>
          <PillAction
            icon={copied ? 'checkmark' : 'copy-outline'}
            label={copied ? 'Copié' : 'Copier'}
            onPress={async () => {
              await Clipboard.setStringAsync(formatInviteCode(link.code) || link.token);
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
  const [rules, setRules] = useState(community.rules ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const cleanRules = rules.split('\n').map((r) => r.trim()).filter(Boolean).join('\n');
  const changed =
    name.trim() !== community.name || description.trim() !== (community.description ?? '') || cleanRules !== (community.rules ?? '');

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
        body: { name: name.trim(), description: description.trim(), rules: cleanRules },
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
        setRules(community.rules ?? '');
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
      <TextField
        label="Règles (une par ligne)"
        value={rules}
        onChangeText={setRules}
        placeholder={'Sois bienveillant\nPas de pub'}
        maxLength={3000}
        multiline
        style={{ minHeight: 110, paddingTop: 12, textAlignVertical: 'top' }}
      />
      <ErrorText>{error}</ErrorText>
      <Button title="Mettre à jour" loading={saving} disabled={!changed} onPress={save} />
    </Sheet>
  );
}

/** Créer ou modifier un salon écrit : nom, sujet, mode annonces. */
function ChannelSheet({
  visible,
  communityId,
  channel,
  onClose,
  onSaved,
  onDelete,
}: {
  visible: boolean;
  communityId: string;
  channel: Channel | null;
  onClose: () => void;
  onSaved: (d: CommunityDetail) => void;
  onDelete: (c: Channel) => void;
}) {
  const [name, setName] = useState('');
  const [topic, setTopic] = useState('');
  const [announcement, setAnnouncement] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const save = async () => {
    if (!name.trim()) {
      setError('Donne un nom au salon.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      onSaved(
        channel
          ? await api<CommunityDetail>(`/communities/${communityId}/channels/${channel.id}`, {
              method: 'PATCH',
              body: { name: name.trim(), topic: topic.trim() || null, announcement },
            })
          : await api<CommunityDetail>(`/communities/${communityId}/channels`, {
              body: { name: name.trim(), type: 'TEXT', topic: topic.trim() || undefined, announcement },
            }),
      );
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
      title={channel ? `Modifier #${channel.name}` : 'Nouveau salon'}
      subtitle={channel ? undefined : 'Un salon écrit, visible par tous les membres.'}
      onShow={() => {
        setName(channel?.name ?? '');
        setTopic(channel?.topic ?? '');
        setAnnouncement(!!channel?.announcement);
        setError('');
      }}
    >
      <TextField label="Nom du salon" value={name} onChangeText={setName} placeholder="ex. entraide" autoCapitalize="none" maxLength={100} />
      <TextField label="Sujet (facultatif)" value={topic} onChangeText={setTopic} placeholder="À quoi sert ce salon ?" maxLength={200} />
      <View style={[communityStyles.card, communityStyles.row]}>
        <Icon name="megaphone-outline" size={22} color={Colors.primaryText} />
        <View style={[communityStyles.rowBody, styles.switchBody]}>
          <View style={{ flex: 1 }}>
            <Text style={styles.rowLabel}>Salon d’annonces</Text>
            <Text style={styles.rowSub}>Seule l’équipe y écrit, tout le monde lit.</Text>
          </View>
          <Switch value={announcement} onValueChange={setAnnouncement} trackColor={{ true: Colors.primary, false: Colors.border2 }} thumbColor={Colors.white} />
        </View>
      </View>
      <ErrorText>{error}</ErrorText>
      <Button title={channel ? 'Enregistrer' : 'Créer le salon'} loading={saving} onPress={save} />
      {channel && <Button title="Supprimer le salon" variant="danger" icon="trash-outline" onPress={() => onDelete(channel)} />}
    </Sheet>
  );
}

const MUTE_OPTIONS = [
  { label: '10 min', minutes: 10 },
  { label: '1 h', minutes: 60 },
  { label: '24 h', minutes: 24 * 60 },
  { label: '7 jours', minutes: 7 * 24 * 60 },
];

/** Fiche d'un membre : message, rôle, sourdine, exclusion, bannissement, signalement. */
function MemberSheet({
  visible,
  member,
  community,
  myId,
  onClose,
  onChanged,
  onReport,
  confirm,
}: {
  visible: boolean;
  member: Member | null;
  community: CommunityDetail;
  myId?: string;
  onClose: () => void;
  onChanged: () => Promise<void>;
  onReport: (m: Member) => void;
  confirm: (title: string, message: string, label: string, action: () => Promise<void>) => void;
}) {
  const [showMute, setShowMute] = useState(false);
  if (!member) return null;
  const myRole = community.myRole;
  const communityId = community.id;
  const isMe = member.user.id === myId;
  const above = !isMe && RANK[myRole] > RANK[member.role];
  const name = displayName(member.user);
  const muted = isMuted(member);

  const run = async (fn: () => Promise<unknown>) => {
    try {
      await fn();
      await onChanged();
    } catch (e) {
      Alert.alert('Oups', (e as Error).message);
    }
  };

  const message = async () => {
    try {
      const conv = await api<Conversation>('/conversations/dm', { body: { userId: member.user.id } });
      onClose();
      router.push({ pathname: '/chat/[id]', params: { id: conv.id } });
    } catch (e) {
      Alert.alert('Oups', (e as Error).message);
    }
  };

  const setRole = (role: CommunityRole) =>
    role === member.role
      ? undefined
      : run(() => api(`/communities/${communityId}/members/${member.user.id}/role`, { method: 'PATCH', body: { role } }));
  const mute = (minutes: number) =>
    run(() => api(`/communities/${communityId}/members/${member.user.id}/mute`, { body: { minutes } }));

  const kick = () => {
    onClose();
    confirm(`Exclure ${name} ?`, 'Ce membre quitte la communauté. Il pourra revenir avec une nouvelle invitation.', 'Exclure', async () => {
      await api(`/communities/${communityId}/members/${member.user.id}`, { method: 'DELETE' });
      await onChanged();
    });
  };
  const ban = () => {
    onClose();
    confirm(`Bannir ${name} ?`, 'Ce membre est exclu et ne pourra plus revenir, même avec un lien ou un code.', 'Bannir', async () => {
      await api(`/communities/${communityId}/bans`, { body: { userId: member.user.id } });
      await onChanged();
    });
  };
  const transfer = () => {
    onClose();
    confirm(`Confier la communauté à ${name} ?`, 'Cette personne devient propriétaire et tu deviens admin.', 'Transférer', async () => {
      await api(`/communities/${communityId}/transfer`, { body: { userId: member.user.id } });
      await onChanged();
    });
  };

  const roleActions: SheetAction[] =
    above && can(community, 'promote')
      ? (['ADMIN', 'MODERATOR', 'MEMBER'] as CommunityRole[])
          .filter((r) => myRole === 'OWNER' || RANK[r] < RANK[myRole])
          .map((r) => ({
            icon: r === 'ADMIN' ? 'shield-checkmark-outline' : r === 'MODERATOR' ? 'shield-half-outline' : 'person-outline',
            label: ROLE_LABELS[r],
            checked: member.role === r,
            onPress: () => void setRole(r),
          }))
      : [];

  const modActions: SheetAction[] = [];
  if (above && can(community, 'mute')) {
    modActions.push(
      muted
        ? { icon: 'notifications-outline', label: 'Lever la sourdine', onPress: () => void mute(0) }
        : { icon: 'notifications-off-outline', label: 'Rendre muet…', onPress: () => setShowMute((v) => !v) },
    );
  }
  if (!isMe && myRole === 'OWNER') modActions.push({ icon: 'crown-outline', label: 'Transférer la propriété', onPress: transfer });
  if (above && can(community, 'kick')) modActions.push({ icon: 'person-remove-outline', label: 'Exclure', danger: true, onPress: kick });
  if (above && can(community, 'ban')) modActions.push({ icon: 'ban-outline', label: 'Bannir', danger: true, onPress: ban });

  return (
    <Sheet visible={visible} onClose={onClose} onShow={() => setShowMute(false)}>
      <ScrollView contentContainerStyle={{ gap: 14 }}>
        <View style={styles.memberHead}>
          <Avatar user={member.user} size={60} />
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={styles.memberHeadName} numberOfLines={1}>
              {name}
              {isMe && <Text style={{ color: Colors.faint }}> (toi)</Text>}
            </Text>
            <Text style={styles.memberHeadRole}>
              {ROLE_LABELS[member.role]}
              {member.joinedAt ? ` · depuis le ${new Date(member.joinedAt).toLocaleDateString('fr-FR')}` : ''}
            </Text>
            {muted && <Text style={[styles.rowSub, { color: Colors.primaryText }]}>Muet jusqu’à {shortDate(member.mutedUntil!)}</Text>}
          </View>
        </View>
        {!isMe && (
          <View style={styles.actions}>
            <PillAction icon="chatbubble-outline" label="Message" primary onPress={message} />
            <PillAction icon="flag-outline" label="Signaler" onPress={() => onReport(member)} />
          </View>
        )}
        {roleActions.length > 0 && (
          <View style={{ gap: 8 }}>
            <GroupTitle>Rôle</GroupTitle>
            <ActionList actions={roleActions} />
          </View>
        )}
        {modActions.length > 0 && (
          <View style={{ gap: 8 }}>
            <GroupTitle>Modération</GroupTitle>
            <ActionList actions={modActions} />
            {showMute && (
              <View style={styles.chips}>
                {MUTE_OPTIONS.map((o) => (
                  <Pressable key={o.minutes} onPress={() => void mute(o.minutes)} style={({ pressed }) => [styles.chip, pressed && { opacity: 0.7 }]}>
                    <Text style={styles.chipText}>{o.label}</Text>
                  </Pressable>
                ))}
              </View>
            )}
          </View>
        )}
      </ScrollView>
    </Sheet>
  );
}

function ToolRow({
  icon,
  label,
  count,
  danger,
  last,
  onPress,
}: {
  icon: React.ComponentProps<typeof Icon>['name'];
  label: string;
  count?: number;
  danger?: boolean;
  last?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [communityStyles.row, pressed && { backgroundColor: Colors.hover }]} accessibilityRole="button">
      <Icon name={icon} size={22} color={danger ? Colors.error : Colors.text} />
      <View style={[communityStyles.rowBody, styles.switchBody, !last && communityStyles.rowBorder]}>
        <Text style={styles.rowLabel}>{label}</Text>
        {!!count && <Badge count={count} />}
        <Icon name="chevron-forward" size={18} color={Colors.faint} />
      </View>
    </Pressable>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue} numberOfLines={1}>
        {value}
      </Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

/** File des signalements de la communauté. */
function ReportsSheet({
  visible,
  community,
  onClose,
  onChanged,
  onOpenMember,
}: {
  visible: boolean;
  community: CommunityDetail;
  onClose: () => void;
  onChanged: () => Promise<void>;
  onOpenMember: (userId: string) => void;
}) {
  const [rows, setRows] = useState<ReportRow[] | null>(null);
  const [error, setError] = useState('');
  const load = () =>
    api<ReportRow[]>(`/communities/${community.id}/reports`)
      .then(setRows)
      .catch((e) => {
        setRows([]);
        setError((e as Error).message);
      });
  const resolve = async (r: ReportRow, status: 'RESOLVED' | 'DISMISSED', deleteMessage?: boolean) => {
    try {
      await api(`/communities/${community.id}/reports/${r.id}`, { method: 'PATCH', body: { status, deleteMessage } });
      await load();
      await onChanged();
    } catch (e) {
      setError((e as Error).message);
    }
  };
  const memberIds = new Set(community.members.map((m) => m.user.id));
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      onShow={() => {
        setRows(null);
        setError('');
        void load();
      }}
      title="Signalements"
      subtitle="Celui qui signale reste anonyme pour la personne visée."
    >
      {rows === null ? (
        <Loading />
      ) : rows.length === 0 ? (
        <Text style={styles.emptyNote}>Rien à examiner pour le moment.</Text>
      ) : (
        <ScrollView style={{ maxHeight: 480 }} contentContainerStyle={{ gap: 12 }}>
          {rows.map((r) => (
            <View key={r.id} style={styles.reportCard}>
              <View style={styles.chips}>
                <View style={styles.reasonTag}>
                  <Text style={styles.reasonTagText}>{REASON_LABEL[r.reason] ?? r.reason}</Text>
                </View>
                {(r.sameTargetCount ?? 1) > 1 && <Text style={styles.rowSub}>{r.sameTargetCount} signalements sur cette personne</Text>}
              </View>
              {r.targetUser && (
                <View style={styles.requestHead}>
                  <Avatar user={r.targetUser as ChatUser} size={36} />
                  <Text style={styles.memberName} numberOfLines={1}>
                    {displayName(r.targetUser as ChatUser)}
                  </Text>
                </View>
              )}
              {r.targetType === 'MESSAGE' && (
                <Text style={styles.quote}>{r.snapshot?.content || r.snapshot?.fileName || 'Message sans texte'}</Text>
              )}
              {!!r.details && <Text style={styles.rowSub}>Précisions : {r.details}</Text>}
              <View style={styles.reportActions}>
                {r.targetType === 'MESSAGE' && !!r.messageId && (
                  <Button title="Supprimer le message" small variant="danger" onPress={() => resolve(r, 'RESOLVED', true)} />
                )}
                {!!r.targetUser && memberIds.has(r.targetUser.id) && (
                  <Button title="Sanctionner…" small variant="secondary" onPress={() => onOpenMember(r.targetUser!.id)} />
                )}
                <Button title="Traité" small onPress={() => resolve(r, 'RESOLVED')} />
                <Button title="Sans suite" small variant="ghost" onPress={() => resolve(r, 'DISMISSED')} />
              </View>
            </View>
          ))}
        </ScrollView>
      )}
      <ErrorText>{error}</ErrorText>
    </Sheet>
  );
}

interface LinkRow {
  id: string;
  token: string;
  code?: string | null;
  label?: string | null;
  state: string;
  uses: number;
  maxUses?: number | null;
  expiresAt?: string | null;
}
const LINK_STATE: Record<string, string> = { active: 'Actif', expired: 'Expiré', disabled: 'Désactivé', exhausted: 'Épuisé' };

/** Codes d'invitation : copier, partager, désactiver, supprimer. */
function LinksSheet({ visible, community, onClose }: { visible: boolean; community: CommunityDetail; onClose: () => void }) {
  const [rows, setRows] = useState<LinkRow[] | null>(null);
  const [error, setError] = useState('');
  const canManageLinks = can(community, 'manageLinks');
  const load = () =>
    api<LinkRow[]>(`/communities/${community.id}/invite-links`)
      .then(setRows)
      .catch((e) => {
        setRows([]);
        setError((e as Error).message);
      });
  const act = async (l: LinkRow, action: 'disable' | 'enable' | 'delete') => {
    try {
      if (action === 'delete') await api(`/communities/${community.id}/invite-links/${l.id}`, { method: 'DELETE' });
      else await api(`/communities/${community.id}/invite-links/${l.id}`, { method: 'PATCH', body: { action } });
      await load();
    } catch (e) {
      setError((e as Error).message);
    }
  };
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      onShow={() => {
        setRows(null);
        setError('');
        void load();
      }}
      title="Codes d’invitation"
      subtitle="Un code se tape dans « Rejoindre » ; le lien s’ouvre directement."
    >
      {rows === null ? (
        <Loading />
      ) : rows.length === 0 ? (
        <Text style={styles.emptyNote}>Aucun code. Crée-en un depuis « Inviter ».</Text>
      ) : (
        <ScrollView style={{ maxHeight: 480 }} contentContainerStyle={{ gap: 12 }}>
          {rows.map((l) => (
            <View key={l.id} style={[styles.reportCard, l.state !== 'active' && { opacity: 0.7 }]}>
              <View style={styles.requestHead}>
                <Text style={[styles.linkCode, { flex: 1, textAlign: 'left' }]} selectable>
                  {formatInviteCode(l.code) || l.token}
                </Text>
                <Text style={styles.rowSub}>{LINK_STATE[l.state] ?? l.state}</Text>
              </View>
              <Text style={styles.rowSub}>
                {l.label ? `${l.label} · ` : ''}
                {l.uses}
                {l.maxUses ? `/${l.maxUses}` : ''} utilisation{l.uses > 1 ? 's' : ''}
                {l.expiresAt ? ` · expire le ${new Date(l.expiresAt).toLocaleDateString('fr-FR')}` : ' · sans expiration'}
              </Text>
              <View style={styles.reportActions}>
                <Button title="Copier" small variant="secondary" icon="copy-outline" onPress={() => Clipboard.setStringAsync(formatInviteCode(l.code) || l.token)} />
                <Button title="Partager" small variant="secondary" icon="share-outline" onPress={() => Share.share({ message: inviteMessage(community.name, l.token) })} />
                {canManageLinks && (
                  <>
                    <Button title={l.state === 'disabled' ? 'Réactiver' : 'Désactiver'} small variant="ghost" onPress={() => act(l, l.state === 'disabled' ? 'enable' : 'disable')} />
                    <Button title="Supprimer" small variant="danger" onPress={() => act(l, 'delete')} />
                  </>
                )}
              </View>
            </View>
          ))}
        </ScrollView>
      )}
      <ErrorText>{error}</ErrorText>
    </Sheet>
  );
}

/** Membres bannis : lever le bannissement. */
function BansSheet({ visible, communityId, onClose }: { visible: boolean; communityId: string; onClose: () => void }) {
  const [rows, setRows] = useState<{ id: string; reason?: string | null; createdAt: string; user: ChatUser }[] | null>(null);
  const [error, setError] = useState('');
  const load = () =>
    api<{ id: string; reason?: string | null; createdAt: string; user: ChatUser }[]>(`/communities/${communityId}/bans`)
      .then(setRows)
      .catch((e) => {
        setRows([]);
        setError((e as Error).message);
      });
  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      onShow={() => {
        setRows(null);
        setError('');
        void load();
      }}
      title="Membres bannis"
    >
      {rows === null ? (
        <Loading />
      ) : rows.length === 0 ? (
        <Text style={styles.emptyNote}>Personne n’est banni.</Text>
      ) : (
        <ScrollView style={{ maxHeight: 420 }}>
          <View style={communityStyles.card}>
            {rows.map((b, i) => (
              <View key={b.id} style={communityStyles.row}>
                <Avatar user={b.user} size={40} />
                <View style={[communityStyles.rowBody, i < rows.length - 1 && communityStyles.rowBorder]}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.memberName} numberOfLines={1}>
                      {displayName(b.user)}
                    </Text>
                    {!!b.reason && <Text style={styles.rowSub}>{b.reason}</Text>}
                  </View>
                  <Button
                    title="Lever"
                    small
                    variant="secondary"
                    onPress={async () => {
                      try {
                        await api(`/communities/${communityId}/bans/${b.user.id}`, { method: 'DELETE' });
                        await load();
                      } catch (e) {
                        setError((e as Error).message);
                      }
                    }}
                  />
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
  roleText: { fontSize: 12, fontFamily: Fonts.bold, color: Colors.primaryText },
  moreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border2,
  },
  moreText: { fontSize: 15, fontFamily: Fonts.bold, color: Colors.primaryText },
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
  chipTextActive: { color: Colors.primaryText },
  request: { padding: 14, gap: 10 },
  requestHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  requestMessage: { fontSize: 15, fontFamily: Fonts.italic, color: Colors.text },
  memberHeadName: { fontSize: 20, fontFamily: Fonts.headingBold, color: Colors.text },
  memberHeadRole: { fontSize: 14, fontFamily: Fonts.regular, color: Colors.muted },
  myRole: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4, paddingHorizontal: 12, paddingVertical: 5, borderRadius: Radius.full, backgroundColor: Colors.primarySoft },
  myRoleText: { fontSize: 13, fontFamily: Fonts.bold, color: Colors.primaryText },
  notice: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: Radius.lg, backgroundColor: 'rgba(245,158,11,0.12)' },
  noticeText: { flex: 1, fontSize: 14, fontFamily: Fonts.regular, color: Colors.text, lineHeight: 20 },
  stats: { flexDirection: 'row', gap: 10 },
  stat: {
    flex: 1,
    paddingVertical: 14,
    paddingHorizontal: 12,
    borderRadius: Radius.lg,
    backgroundColor: Colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border2,
    gap: 2,
  },
  statValue: { fontSize: 20, fontFamily: Fonts.headingBold, color: Colors.text },
  statLabel: { fontSize: 13, fontFamily: Fonts.regular, color: Colors.muted },
  rule: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingHorizontal: 16, paddingVertical: 14 },
  ruleNum: { width: 26, height: 26, borderRadius: 13, backgroundColor: Colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  ruleNumText: { fontSize: 13, fontFamily: Fonts.bold, color: Colors.primaryText },
  ruleText: { flex: 1, fontSize: 15, fontFamily: Fonts.regular, color: Colors.text, lineHeight: 21, paddingTop: 2 },
  emptyRules: { padding: 16, borderRadius: Radius.lg, borderWidth: 1, borderStyle: 'dashed', borderColor: Colors.border2 },
  reportCard: {
    gap: 10,
    padding: 16,
    borderRadius: Radius.xl,
    backgroundColor: Colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border2,
  },
  reasonTag: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: Radius.full, backgroundColor: 'rgba(179,38,30,0.12)' },
  reasonTagText: { fontSize: 12, fontFamily: Fonts.bold, color: Colors.error },
  quote: { fontSize: 15, fontFamily: Fonts.regular, color: Colors.text, padding: 12, borderRadius: Radius.md, backgroundColor: Colors.hover, borderLeftWidth: 3, borderLeftColor: Colors.error },
  reportActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
}));
