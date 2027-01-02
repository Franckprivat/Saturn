import { useCallback, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Avatar } from '@/components/ui/avatar';
import { Button, EmptyState, ErrorText, Loading, TextField } from '@/components/ui';
import { Colors, Fonts, Radius, themedStyles } from '@/constants/theme';
import { api } from '@/lib/api';

/** Réponse de GET /community-invitations/link/:token */
interface LinkPreview {
  state: 'active' | 'expired' | 'disabled' | 'exhausted' | 'not_found';
  community?: { id: string; name: string; image?: string | null; description?: string | null; memberCount: number };
  joinPolicy?: 'OPEN' | 'APPROVAL';
  alreadyMember?: boolean;
  banned?: boolean;
  requestPending?: boolean;
}

const DEAD_LINK: Record<string, { title: string; text: string }> = {
  not_found: { title: 'Invitation introuvable', text: "Ce lien ou ce code n'existe pas. Vérifie qu'il est complet." },
  expired: { title: 'Invitation expirée', text: 'Demande un nouveau lien à un membre de la communauté.' },
  disabled: { title: 'Invitation désactivée', text: 'Ce lien a été désactivé par les modérateurs.' },
  exhausted: { title: 'Invitation épuisée', text: "Ce lien a atteint son nombre maximal d'utilisations." },
};

/**
 * Aperçu d'une invitation par lien ou par code : même adresse que sur le site
 * (/communities/join/<code>), pour que les liens ouvrent l'appli quand elle est installée.
 */
export default function JoinCommunityScreen() {
  const { token } = useLocalSearchParams<{ token: string }>();
  const [preview, setPreview] = useState<LinkPreview | null>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [requested, setRequested] = useState(false);

  const load = useCallback(async () => {
    try {
      setPreview(await api<LinkPreview>(`/community-invitations/link/${encodeURIComponent(token)}`));
    } catch (e) {
      setPreview({ state: 'not_found' });
      setError((e as Error).message);
    }
  }, [token]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const open = (id: string) => router.replace({ pathname: '/community/[id]', params: { id } });

  const join = async () => {
    setError('');
    setSubmitting(true);
    try {
      const res = await api<{ id: string; joined?: boolean; requested?: boolean }>(
        `/community-invitations/link/${encodeURIComponent(token)}/join`,
        { body: message.trim() ? { message: message.trim() } : {} },
      );
      if (res.requested) setRequested(true);
      else open(res.id);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSubmitting(false);
    }
  };

  if (!preview) return <Loading />;
  const c = preview.community;
  if (preview.state !== 'active' || !c) {
    const dead = DEAD_LINK[preview.state] ?? DEAD_LINK.not_found;
    return (
      <>
        <Stack.Screen options={{ title: 'Invitation' }} />
        <EmptyState icon="link-outline" title={dead.title} text={dead.text} />
      </>
    );
  }

  const approval = preview.joinPolicy === 'APPROVAL';
  const pending = requested || preview.requestPending;

  return (
    <>
      <Stack.Screen options={{ title: 'Invitation' }} />
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.card}>
          <Avatar name={c.name} image={c.image} size={88} />
          <Text style={styles.kicker}>Tu es invité à rejoindre</Text>
          <Text style={styles.title}>{c.name}</Text>
          {!!c.description && <Text style={styles.description}>{c.description}</Text>}
          <Text style={styles.meta}>
            {c.memberCount} membre{c.memberCount > 1 ? 's' : ''}
            {approval ? ' · Adhésion validée par les modérateurs' : ''}
          </Text>
        </View>

        {preview.banned ? (
          <Text style={styles.notice}>Tu as été banni de cette communauté : tu ne peux pas la rejoindre.</Text>
        ) : preview.alreadyMember ? (
          <Button title="Ouvrir la communauté" icon="arrow-forward" onPress={() => open(c.id)} />
        ) : pending ? (
          <View style={styles.pending}>
            <Text style={styles.pendingTitle}>Demande envoyée</Text>
            <Text style={styles.pendingText}>Les modérateurs vont l&apos;examiner. Tu recevras une notification.</Text>
          </View>
        ) : (
          <View style={{ gap: 12 }}>
            {approval && (
              <TextField
                label="Un mot pour les modérateurs (facultatif)"
                value={message}
                onChangeText={setMessage}
                placeholder="Qui es-tu, qui t'a invité…"
                maxLength={300}
                multiline
                style={{ minHeight: 72, paddingTop: 12, textAlignVertical: 'top' }}
              />
            )}
            <ErrorText>{error}</ErrorText>
            <Button title={approval ? 'Demander à rejoindre' : 'Rejoindre'} loading={submitting} onPress={join} />
          </View>
        )}
      </ScrollView>
    </>
  );
}

const styles = themedStyles(() => ({
  container: { padding: 16, gap: 18, paddingBottom: 40 },
  card: {
    alignItems: 'center',
    gap: 6,
    padding: 24,
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border2,
  },
  kicker: { marginTop: 8, fontSize: 14, fontFamily: Fonts.regular, color: Colors.muted },
  title: { fontSize: 24, fontFamily: Fonts.headingBold, color: Colors.text, textAlign: 'center' },
  description: { fontSize: 15, fontFamily: Fonts.regular, color: Colors.muted, textAlign: 'center', lineHeight: 21 },
  meta: { fontSize: 13, fontFamily: Fonts.regular, color: Colors.faint, textAlign: 'center' },
  notice: { fontSize: 15, fontFamily: Fonts.regular, color: Colors.error, textAlign: 'center' },
  pending: { padding: 16, borderRadius: Radius.lg, backgroundColor: Colors.primarySoft, gap: 4 },
  pendingTitle: { fontSize: 16, fontFamily: Fonts.bold, color: Colors.primaryText },
  pendingText: { fontSize: 14, fontFamily: Fonts.regular, color: Colors.text },
}));
