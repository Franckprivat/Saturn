import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { Icon } from '@/components/icon';

import { Avatar } from '@/components/avatar';
import { Button, ErrorText, TextField } from '@/components/ui';
import { Colors, Fonts, themedStyles } from '@/constants/theme';
import { api, uploadFile } from '@/lib/api';
import type { Conversation } from '@/lib/types';
import { loadConversations } from '@/hooks/use-realtime';

/** Nom, description et photo d'un groupe (admins seulement, comme sur le site). */
export default function EditGroupScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const insets = useSafeAreaInsets();
  const [loaded, setLoaded] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [image, setImage] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api<Conversation>(`/conversations/${id}`)
      .then((c) => {
        setName(c.name || '');
        setDescription(c.description || '');
        setImage(c.image || null);
        setLoaded(true);
      })
      .catch((e: Error) => setError(e.message));
  }, [id]);

  const pickImage = async () => {
    try {
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.8,
        allowsEditing: true,
        aspect: [1, 1],
      });
      const asset = !res.canceled ? res.assets[0] : undefined;
      if (!asset) return;
      setUploading(true);
      const type = asset.mimeType === 'image/png' || asset.mimeType === 'image/webp' ? asset.mimeType : 'image/jpeg';
      const uploaded = await uploadFile({ uri: asset.uri, name: asset.fileName || `groupe.${type.split('/')[1]}`, type });
      setImage(uploaded.url);
    } catch (e) {
      Alert.alert('Photo non importée', (e as Error).message);
    } finally {
      setUploading(false);
    }
  };

  const save = async () => {
    setError('');
    if (!name.trim()) return setError('Donne un nom au groupe.');
    setSaving(true);
    try {
      await api(`/conversations/${id}`, {
        method: 'PATCH',
        body: { name: name.trim(), description: description.trim(), image },
      });
      await loadConversations().catch(() => {});
      router.back();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: Colors.bg }}>
      <Stack.Screen
        options={{
          headerLeft: () => (
            <Pressable onPress={() => router.back()} hitSlop={8} accessibilityRole="button">
              <Text style={styles.cancel}>Annuler</Text>
            </Pressable>
          ),
        }}
      />
      {!loaded && !error ? (
        <ActivityIndicator style={{ marginTop: 32 }} color={Colors.primary} />
      ) : (
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
            <Pressable onPress={pickImage} style={styles.photo} accessibilityRole="button" accessibilityLabel="Changer la photo du groupe">
              <Avatar name={name || 'Groupe'} image={image} size={104} />
              <View style={styles.photoBadge}>
                {uploading ? <ActivityIndicator color="#fff" size="small" /> : <Icon name="camera" size={18} color="#fff" />}
              </View>
            </Pressable>
            {!!image && (
              <Pressable onPress={() => setImage(null)} hitSlop={6} style={{ alignSelf: 'center' }}>
                <Text style={styles.removePhoto}>Retirer la photo</Text>
              </Pressable>
            )}
            <TextField label="Nom du groupe" value={name} onChangeText={setName} maxLength={80} />
            <TextField
              label="Description"
              value={description}
              onChangeText={setDescription}
              placeholder="De quoi parle ce groupe ?"
              multiline
              maxLength={500}
              style={{ minHeight: 96, textAlignVertical: 'top', paddingTop: 12 }}
            />
            {!!error && <ErrorText>{error}</ErrorText>}
          </ScrollView>
          <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
            <Button title="Enregistrer" onPress={save} loading={saving} disabled={uploading || !loaded} />
          </View>
        </KeyboardAvoidingView>
      )}
    </View>
  );
}

const styles = themedStyles(() => ({
  page: { padding: 20, gap: 16 },
  cancel: { fontSize: 16, fontFamily: Fonts.regular, color: Colors.primary },
  photo: { alignSelf: 'center' },
  photoBadge: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: Colors.primary,
    borderWidth: 3,
    borderColor: Colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  removePhoto: { fontSize: 14, fontFamily: Fonts.regular, color: Colors.error },
  footer: {
    paddingHorizontal: 16,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border2,
  },
}));
