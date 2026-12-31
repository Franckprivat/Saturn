import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, Stack } from 'expo-router';
import { Button, Loading, TextField } from '@/components/ui';
import { Colors, Fonts, Radius, themedStyles } from '@/constants/theme';
import { api } from '@/lib/api';
import { SOCIAL_FIELDS } from '@/lib/profile-options';
import type { Profile } from '@/lib/types';
import { useSessionStore } from '@/store/session';

/** Liens vers tes réseaux, visibles sur ta fiche contact et ton profil public (comme sur le site). */
export default function LinksScreen() {
  const profile = useSessionStore((s) => s.profile);
  if (!profile) return <Loading />;
  return <LinksForm key={profile.id} profile={profile} />;
}

function LinksForm({ profile }: { profile: Profile }) {
  const setProfile = useSessionStore((s) => s.setProfile);
  const initial = profile.socialLinks ?? {};
  const [links, setLinks] = useState<Record<string, string>>(initial);
  const [saving, setSaving] = useState(false);

  const dirty = SOCIAL_FIELDS.some(({ key }) => (links[key] ?? '').trim() !== (initial[key] ?? ''));

  const save = async () => {
    const clean: Record<string, string> = {};
    for (const { key, label } of SOCIAL_FIELDS) {
      const url = (links[key] ?? '').trim();
      if (!url) continue;
      if (!/^https?:\/\//i.test(url)) {
        Alert.alert('Lien invalide', `Le lien ${label} doit commencer par https://`);
        return;
      }
      clean[key] = url;
    }
    setSaving(true);
    try {
      const updated = await api<Profile>('/users/me', { method: 'PATCH', body: { socialLinks: clean } });
      setProfile({ ...profile, ...updated });
      router.back();
    } catch (e) {
      Alert.alert('Enregistrement impossible', (e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
      <Stack.Screen options={{ title: 'Mes liens' }} />
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Text style={styles.intro}>Tes liens seront visibles sur ton profil, par tes contacts et sur ta page publique.</Text>
        <View style={styles.card}>
          {SOCIAL_FIELDS.map(({ key, label, placeholder }) => (
            <TextField
              key={key}
              label={label}
              value={links[key] ?? ''}
              onChangeText={(v) => setLinks((l) => ({ ...l, [key]: v }))}
              placeholder={placeholder}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              maxLength={300}
            />
          ))}
        </View>
        <Button title="Enregistrer" onPress={save} loading={saving} disabled={!dirty} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = themedStyles(() => ({
  container: { padding: 16, gap: 16, paddingBottom: 40 },
  intro: { fontSize: 14, fontFamily: Fonts.regular, color: Colors.muted, paddingHorizontal: 4, lineHeight: 20 },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    padding: 16,
    gap: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border2,
  },
}));
