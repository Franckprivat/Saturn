import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Check, Clock, MessageCircle, UserPlus, X } from 'lucide-react-native';
import { Avatar } from '@/components/ui/avatar';
import { Colors, Fonts, Radius, themedStyles } from '@/constants/theme';
import { api, ApiError } from '@/lib/api';
import type { SharedProfile } from '@/lib/profile-share';
import type { Conversation } from '@/lib/types';
import { useSessionStore } from '@/store/session';

/** Profil ouvert depuis un QR code, un lien saturn://u/… ou une carte de contact. */
export default function SharedProfileScreen() {
  const { token } = useLocalSearchParams<{ token: string }>();
  const signedIn = useSessionStore((s) => !!s.profile);
  const [profile, setProfile] = useState<SharedProfile | null>(null);
  const [error, setError] = useState<{ expired: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let alive = true;
    api<SharedProfile>(`/profile-share/${encodeURIComponent(token)}`)
      .then((p) => alive && setProfile(p))
      .catch((e: ApiError) => alive && setError({ expired: e.status === 410, text: e.message }));
    return () => {
      alive = false;
    };
  }, [token]);

  const add = async () => {
    setBusy(true);
    try {
      const r = await api<{ status: string }>(`/profile-share/${encodeURIComponent(token)}/add`, { method: 'POST' });
      const friends = r.status === 'ACCEPTED';
      setProfile((p) => (p ? { ...p, relation: friends ? 'friend' : 'pending_sent' } : p));
      setNotice(friends ? 'Vous êtes maintenant amis.' : 'Demande d’ami envoyée.');
    } catch (e) {
      setNotice((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const message = async () => {
    if (!profile?.id) return;
    setBusy(true);
    try {
      const conv = await api<Conversation>('/conversations/dm', { body: { userId: profile.id } });
      router.replace({ pathname: '/chat/[id]', params: { id: conv.id } });
    } catch (e) {
      setNotice((e as Error).message);
      setBusy(false);
    }
  };

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ title: 'Profil' }} />
      <View style={styles.card}>
        {!profile && !error && <ActivityIndicator color={Colors.primaryText} style={{ marginVertical: 60 }} />}

        {error && (
          <View style={styles.center}>
            <View style={styles.errorIcon}>
              {error.expired ? <Clock size={28} color={Colors.error} /> : <X size={28} color={Colors.error} />}
            </View>
            <Text style={styles.title}>{error.expired ? 'QR code expiré' : 'Lien introuvable'}</Text>
            <Text style={styles.bio}>{error.text}</Text>
          </View>
        )}

        {profile && (
          <View style={styles.center}>
            <Avatar user={profile} size={112} />
            <Text style={styles.title}>{profile.nickname}</Text>
            {profile.bio ? <Text style={styles.bio}>{profile.bio}</Text> : null}

            <View style={styles.actions}>
              {(!signedIn || profile.relation === undefined) && (
                <>
                  <Text style={styles.bio}>Connecte-toi à Saturn pour ajouter {profile.nickname} en ami.</Text>
                  {!signedIn && (
                    <Primary icon={<UserPlus size={18} color="#fff" />} label="Se connecter" onPress={() => router.replace('/login')} />
                  )}
                </>
              )}
              {profile.relation === 'none' && (
                <Primary icon={<UserPlus size={18} color="#fff" />} label={busy ? 'Envoi…' : 'Ajouter en ami'} onPress={add} disabled={busy} />
              )}
              {profile.relation === 'pending_received' && (
                <Primary icon={<Check size={18} color="#fff" />} label="Accepter sa demande" onPress={add} disabled={busy} />
              )}
              {profile.relation === 'pending_sent' && (
                <View style={styles.secondary}>
                  <Clock size={18} color={Colors.text} />
                  <Text style={styles.secondaryText}>Demande envoyée</Text>
                </View>
              )}
              {profile.relation === 'friend' && (
                <Primary icon={<MessageCircle size={18} color="#fff" />} label="Envoyer un message" onPress={message} disabled={busy} />
              )}
              {profile.relation === 'blocked' && (
                <Text style={styles.bio}>Tu as bloqué cette personne. Débloque-la depuis tes amis pour l’ajouter.</Text>
              )}
              {profile.relation === 'self' && <Text style={styles.bio}>C’est ton profil, tel que les autres le voient.</Text>}
              {notice ? <Text style={styles.notice}>{notice}</Text> : null}
            </View>
          </View>
        )}
      </View>
    </View>
  );
}

function Primary({ icon, label, onPress, disabled }: { icon: React.ReactNode; label: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [styles.primary, (pressed || disabled) && { opacity: 0.75 }]}
    >
      {icon}
      <Text style={styles.primaryText}>{label}</Text>
    </Pressable>
  );
}

const styles = themedStyles(() => ({
  container: { flex: 1, padding: 16, justifyContent: 'center', backgroundColor: Colors.bg },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border2,
    padding: 24,
  },
  center: { alignItems: 'center', gap: 8 },
  title: { fontSize: 24, fontFamily: Fonts.headingBold, color: Colors.text, marginTop: 8, textAlign: 'center' },
  bio: { fontSize: 14, fontFamily: Fonts.regular, color: Colors.muted, textAlign: 'center', lineHeight: 20 },
  errorIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(179,38,30,0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actions: { alignSelf: 'stretch', gap: 10, marginTop: 16 },
  primary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Colors.primary,
    borderRadius: Radius.lg,
    paddingVertical: 14,
  },
  primaryText: { color: '#fff', fontSize: 15, fontFamily: Fonts.bold },
  secondary: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: Colors.hover,
    borderRadius: Radius.lg,
    paddingVertical: 14,
  },
  secondaryText: { color: Colors.text, fontSize: 15, fontFamily: Fonts.bold },
  notice: { textAlign: 'center', color: Colors.muted, fontSize: 13, fontFamily: Fonts.regular },
}));
