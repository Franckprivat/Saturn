import { useCallback, useState } from 'react';
import { Alert, Pressable, RefreshControl, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Avatar } from '@/components/avatar';
import { GroupTitle, PillAction, Sheet, communityStyles } from '@/components/community-ui';
import { Button, EmptyState, ErrorText, Loading, TextField } from '@/components/ui';
import { Colors, Radius } from '@/constants/theme';
import { api } from '@/lib/api';
import { displayName } from '@/lib/format';
import type { ChatUser, CommunitySummary } from '@/lib/types';

interface Invite {
  id: string;
  inviter: ChatUser;
  community: { id: string; name: string; image?: string | null; _count?: { members: number } };
}

const ROLE_LABELS: Record<string, string> = {
  OWNER: 'Propriétaire',
  ADMIN: 'Admin',
  MODERATOR: 'Modérateur',
  MEMBER: 'Membre',
};

/** Accepte un lien complet (https://…/communities/join/abc) ou le code seul. */
function extractToken(input: string): string {
  const trimmed = input.trim();
  const match = trimmed.match(/join\/([^/?#\s]+)/);
  return match ? match[1] : trimmed.split(/[/?#]/).filter(Boolean).pop() || '';
}

export default function CommunitiesScreen() {
  const [communities, setCommunities] = useState<CommunitySummary[] | null>(null);
  const [invites, setInvites] = useState<Invite[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [sheet, setSheet] = useState<'join' | 'create' | null>(null);
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [description, setDescription] = useState('');
  const [query, setQuery] = useState('');

  const load = useCallback(async () => {
    try {
      const [c, i] = await Promise.all([
        api<CommunitySummary[]>('/communities'),
        api<Invite[]>('/community-invitations/me').catch(() => []),
      ]);
      setCommunities(c);
      setInvites(i);
    } catch {
      setCommunities((prev) => prev ?? []);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const openSheet = (kind: 'join' | 'create') => {
    setValue('');
    setDescription('');
    setError('');
    setSheet(kind);
  };

  const submit = async () => {
    setError('');
    if (!value.trim()) {
      setError(sheet === 'join' ? "Colle le lien ou le code d'invitation." : 'Donne un nom à ta communauté.');
      return;
    }
    setSubmitting(true);
    try {
      if (sheet === 'join') {
        const res = await api<{ id: string; name: string; joined?: boolean; requested?: boolean }>(
          `/community-invitations/link/${encodeURIComponent(extractToken(value))}/join`,
          { body: {} },
        );
        setSheet(null);
        await load();
        if (res.requested) {
          Alert.alert('Demande envoyée', `Les modérateurs de « ${res.name} » vont examiner ta demande.`);
        } else {
          router.push({ pathname: '/community/[id]', params: { id: res.id } });
        }
      } else {
        const created = await api<{ id: string }>('/communities', {
          body: { name: value.trim(), description: description.trim() || undefined },
        });
        setSheet(null);
        await load();
        router.push({ pathname: '/community/[id]', params: { id: created.id } });
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  const respond = async (invite: Invite, accept: boolean) => {
    try {
      await api(`/community-invitations/${invite.id}/${accept ? 'accept' : 'decline'}`, { method: 'POST' });
      await load();
      if (accept) router.push({ pathname: '/community/[id]', params: { id: invite.community.id } });
    } catch (e) {
      Alert.alert('Oups', (e as Error).message);
    }
  };

  if (!communities) return <Loading />;

  const q = query.trim().toLowerCase();
  const visible = q
    ? communities.filter((c) => c.name.toLowerCase().includes(q) || c.description?.toLowerCase().includes(q))
    : communities;

  return (
    <View style={{ flex: 1 }}>
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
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
        <View style={styles.actions}>
          <PillAction icon="enter-outline" label="Rejoindre" onPress={() => openSheet('join')} />
          <PillAction icon="add" label="Créer" primary onPress={() => openSheet('create')} />
        </View>

        {invites.length > 0 && (
          <View style={styles.section}>
            <GroupTitle>Invitations · {invites.length}</GroupTitle>
            <View style={communityStyles.card}>
              {invites.map((inv, i) => (
                <View key={inv.id} style={communityStyles.row}>
                  <Avatar name={inv.community.name} image={inv.community.image} size={44} />
                  <View style={[communityStyles.rowBody, i < invites.length - 1 && communityStyles.rowBorder]}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.name} numberOfLines={1}>
                        {inv.community.name}
                      </Text>
                      <Text style={styles.sub} numberOfLines={1}>
                        {displayName(inv.inviter)} t&apos;invite
                      </Text>
                    </View>
                    <Pressable
                      hitSlop={6}
                      onPress={() => respond(inv, false)}
                      style={styles.roundBtn}
                      accessibilityLabel="Refuser l'invitation"
                    >
                      <Ionicons name="close" size={18} color={Colors.muted} />
                    </Pressable>
                    <Button title="Rejoindre" small onPress={() => respond(inv, true)} />
                  </View>
                </View>
              ))}
            </View>
          </View>
        )}

        {communities.length === 0 ? (
          <EmptyState
            icon="planet-outline"
            title="Aucune communauté"
            text="Rejoins une communauté avec un lien d'invitation, ou crée la tienne."
          />
        ) : (
          <View style={styles.section}>
            {communities.length > 5 && (
              <View style={styles.search}>
                <Ionicons name="search" size={18} color={Colors.faint} />
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  placeholder="Rechercher une communauté"
                  placeholderTextColor={Colors.faint}
                  style={styles.searchInput}
                  autoCorrect={false}
                />
              </View>
            )}
            <GroupTitle>Mes communautés · {communities.length}</GroupTitle>
            <View style={communityStyles.card}>
              {visible.map((item, i) => (
                <Pressable
                  key={item.id}
                  onPress={() => router.push({ pathname: '/community/[id]', params: { id: item.id } })}
                  style={({ pressed }) => [communityStyles.row, pressed && { backgroundColor: Colors.hover }]}
                >
                  <Avatar name={item.name} image={item.image} size={52} />
                  <View style={[communityStyles.rowBody, { paddingVertical: 14 }, i < visible.length - 1 && communityStyles.rowBorder]}>
                    <View style={{ flex: 1, gap: 2 }}>
                      <Text style={styles.name} numberOfLines={1}>
                        {item.name}
                      </Text>
                      {!!item.description && (
                        <Text style={styles.sub} numberOfLines={1}>
                          {item.description}
                        </Text>
                      )}
                      <Text style={styles.meta}>
                        {item.memberCount} membre{item.memberCount > 1 ? 's' : ''}
                        {item.myRole !== 'MEMBER' && (
                          <Text style={{ color: Colors.primary, fontWeight: '700' }}> · {ROLE_LABELS[item.myRole]}</Text>
                        )}
                      </Text>
                    </View>
                    <Ionicons name="chevron-forward" size={18} color={Colors.faint} />
                  </View>
                </Pressable>
              ))}
              {visible.length === 0 && <Text style={styles.noMatch}>Aucune communauté ne correspond.</Text>}
            </View>
          </View>
        )}
      </ScrollView>

      <Sheet
        visible={!!sheet}
        onClose={() => setSheet(null)}
        title={sheet === 'join' ? 'Rejoindre une communauté' : 'Créer une communauté'}
        subtitle={
          sheet === 'join'
            ? "Colle le lien ou le code qu'on t'a envoyé."
            : 'Tu pourras ajouter des salons et inviter tes amis ensuite.'
        }
      >
        <TextField
          label={sheet === 'join' ? "Lien ou code d'invitation" : 'Nom'}
          value={value}
          onChangeText={setValue}
          placeholder={sheet === 'join' ? 'https://…/communities/join/…' : 'Ma communauté'}
          autoCapitalize={sheet === 'join' ? 'none' : 'sentences'}
          autoCorrect={sheet !== 'join'}
          autoFocus
          maxLength={sheet === 'join' ? 300 : 100}
          onSubmitEditing={sheet === 'join' ? submit : undefined}
        />
        {sheet === 'create' && (
          <TextField
            label="Description (facultative)"
            value={description}
            onChangeText={setDescription}
            placeholder="De quoi on parle ici ?"
            maxLength={300}
          />
        )}
        <ErrorText>{error}</ErrorText>
        <Button title={sheet === 'join' ? 'Rejoindre' : 'Créer'} loading={submitting} onPress={submit} />
      </Sheet>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { padding: 16, paddingBottom: 32, gap: 18, flexGrow: 1 },
  actions: { flexDirection: 'row', gap: 12 },
  section: { gap: 8 },
  name: { fontSize: 16, fontWeight: '700', color: Colors.text },
  sub: { fontSize: 14, color: Colors.muted },
  meta: { fontSize: 12, color: Colors.faint },
  roundBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.hover,
  },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: Colors.hover,
    borderRadius: Radius.full,
    paddingHorizontal: 14,
    marginBottom: 6,
  },
  searchInput: { flex: 1, paddingVertical: 10, fontSize: 16, color: Colors.text },
  noMatch: { padding: 16, color: Colors.faint, textAlign: 'center' },
});
