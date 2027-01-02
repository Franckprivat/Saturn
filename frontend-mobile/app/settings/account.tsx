import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, Stack } from 'expo-router';
import { SettingsCard, SettingsRow } from '@/components/ui/settings';
import { Button, Loading, TextField } from '@/components/ui';
import { Colors, Fonts, Radius, themedStyles } from '@/constants/theme';
import { api } from '@/lib/api';
import { authClient } from '@/lib/auth-client';
import { memberSince } from '@/lib/profile-options';
import type { Profile } from '@/lib/types';
import { useSessionStore } from '@/store/session';

/** Compte : prénom, nom, e-mail et date d'inscription (panneau « Compte » du site). */
export default function AccountScreen() {
  const profile = useSessionStore((s) => s.profile);
  if (!profile) return <Loading />;
  return <AccountForm key={profile.id} profile={profile} />;
}

function AccountForm({ profile }: { profile: Profile }) {
  const setProfile = useSessionStore((s) => s.setProfile);
  const [firstName, setFirstName] = useState(profile.firstName ?? '');
  const [lastName, setLastName] = useState(profile.lastName ?? '');
  const [saving, setSaving] = useState(false);

  const dirty = firstName.trim() !== (profile.firstName ?? '') || lastName.trim() !== (profile.lastName ?? '');

  const save = async () => {
    setSaving(true);
    try {
      // Prénom et nom sont des champs better-auth (déclarés côté serveur avec input: true)
      const { error } = await authClient.updateUser({ firstName: firstName.trim(), lastName: lastName.trim() });
      if (error) throw new Error(error.message || 'Erreur du serveur');
      const fresh = await api<Profile>('/users/me');
      setProfile({ ...profile, ...fresh });
      router.back();
    } catch (e) {
      Alert.alert('Enregistrement impossible', (e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
      <Stack.Screen options={{ title: 'Compte' }} />
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.card}>
          <TextField label="Prénom" value={firstName} onChangeText={setFirstName} placeholder="Jean" autoComplete="given-name" maxLength={50} />
          <TextField label="Nom" value={lastName} onChangeText={setLastName} placeholder="Dupont" autoComplete="family-name" maxLength={50} />
        </View>
        {dirty && <Button title="Enregistrer" onPress={save} loading={saving} />}
        <View style={styles.info}>
          <InfoRow label="E-mail" value={profile.email} />
          <InfoRow label="Membre depuis" value={memberSince(profile.createdAt)} last />
        </View>
        <SettingsCard>
          <SettingsRow href="/settings/password" icon="shield-checkmark-outline" label="Changer de mot de passe" last />
        </SettingsCard>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function InfoRow({ label, value, last }: { label: string; value: string; last?: boolean }) {
  return (
    <View style={[styles.row, !last && styles.rowBorder]}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

const styles = themedStyles(() => ({
  container: { padding: 16, gap: 16, paddingBottom: 40 },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    padding: 16,
    gap: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border2,
  },
  info: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    paddingHorizontal: 18,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border2,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 16 },
  rowBorder: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: Colors.border2 },
  rowLabel: { fontSize: 16, fontFamily: Fonts.regular, color: Colors.muted },
  rowValue: { flex: 1, textAlign: 'right', fontSize: 16, fontFamily: Fonts.medium, color: Colors.text },
}));
