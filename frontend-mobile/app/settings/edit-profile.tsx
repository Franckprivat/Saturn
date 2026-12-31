import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, Stack } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { Avatar } from '@/components/avatar';
import { Button, Loading, TextField } from '@/components/ui';
import { Colors, Fonts, Radius, themedStyles } from '@/constants/theme';
import { api, uploadFile } from '@/lib/api';
import type { Profile } from '@/lib/types';
import { useSessionStore } from '@/store/session';

export default function EditProfileScreen() {
  const profile = useSessionStore((s) => s.profile);
  if (!profile) return <Loading />;
  return <EditForm key={profile.id} profile={profile} />;
}

function EditForm({ profile }: { profile: Profile }) {
  const setProfile = useSessionStore((s) => s.setProfile);
  const [nickname, setNickname] = useState(profile.nickname ?? '');
  const [bio, setBio] = useState(profile.bio ?? '');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const dirty = nickname.trim() !== (profile.nickname ?? '') || bio.trim() !== (profile.bio ?? '');

  const save = async () => {
    if (!nickname.trim()) {
      Alert.alert('Pseudo requis', 'Ton pseudo ne peut pas être vide.');
      return;
    }
    setSaving(true);
    try {
      const updated = await api<Profile>('/users/me', {
        method: 'PATCH',
        body: { nickname: nickname.trim(), bio: bio.trim() },
      });
      setProfile({ ...profile, ...updated });
      router.back();
    } catch (e) {
      Alert.alert('Enregistrement impossible', (e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const changePhoto = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });
    if (res.canceled || !res.assets[0]) return;
    const asset = res.assets[0];
    setUploading(true);
    try {
      const type = asset.mimeType || 'image/jpeg';
      const uploaded = await uploadFile({ uri: asset.uri, name: asset.fileName || 'avatar.jpg', type });
      const updated = await api<Profile>('/users/me', { method: 'PATCH', body: { image: uploaded.url } });
      setProfile({ ...profile, ...updated });
    } catch (e) {
      Alert.alert('Photo non modifiée', (e as Error).message);
    } finally {
      setUploading(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
      <Stack.Screen options={{ title: 'Modifier le profil' }} />
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <Pressable onPress={changePhoto} disabled={uploading} style={styles.photo} accessibilityRole="button">
          <Avatar user={profile} size={110} />
          <Text style={styles.photoLink}>{uploading ? 'Envoi de la photo…' : 'Changer la photo'}</Text>
        </Pressable>
        <View style={styles.card}>
          <TextField label="Pseudo" value={nickname} onChangeText={setNickname} maxLength={50} />
          <TextField
            label="Statut"
            value={bio}
            onChangeText={setBio}
            maxLength={300}
            multiline
            placeholder="Quoi de neuf ?"
            style={{ minHeight: 80, paddingTop: 12, textAlignVertical: 'top' }}
          />
        </View>
        <Button title="Enregistrer" onPress={save} loading={saving} disabled={!dirty} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = themedStyles(() => ({
  container: { padding: 16, gap: 16 },
  photo: { alignItems: 'center', gap: 10, paddingVertical: 8 },
  photoLink: { color: Colors.primary, fontSize: 15, fontFamily: Fonts.semibold },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    padding: 16,
    gap: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border2,
  },
}));
