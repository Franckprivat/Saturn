import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Stack, useLocalSearchParams } from 'expo-router';
import { Image } from 'expo-image';
import { Icon } from '@/components/ui/icon';

import { VoiceMessage } from '@/components/chat/voice-message';
import { EmptyState, Segmented } from '@/components/ui';
import { Colors, Fonts, Radius, themedStyles } from '@/constants/theme';
import { api } from '@/lib/api';
import { ConvThemeProvider, makeConvTheme } from '@/lib/conv-theme';
import { displayName, formatDayLabel } from '@/lib/format';
import { mediaUrl } from '@/lib/media';
import type { ChatMessage } from '@/lib/types';
import { useConvPrefs } from '@/store/conv-prefs';

type Tab = 'media' | 'docs' | 'voice';

/** Fichiers partagés dans une discussion : photos et vidéos, documents, vocaux. */
export default function ConversationMediaScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const prefs = useConvPrefs(id);
  const theme = makeConvTheme(prefs.bubble);
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [files, setFiles] = useState<ChatMessage[] | null>(null);
  const [error, setError] = useState('');
  const [tab, setTab] = useState<Tab>('media');
  const [viewer, setViewer] = useState<string | null>(null);

  useEffect(() => {
    // GET /conversations/:id joint les messages avec fichier de la discussion
    api<{ messages?: ChatMessage[] }>(`/conversations/${id}`)
      .then((c) => setFiles([...(c.messages ?? [])].filter((m) => m.fileUrl && !m.deletedAt).reverse()))
      .catch((e: Error) => setError(e.message || 'Erreur'));
  }, [id]);

  const media = (files ?? []).filter((m) => m.fileType?.startsWith('image/') || m.fileType?.startsWith('video/'));
  const voices = (files ?? []).filter((m) => m.fileType?.startsWith('audio/'));
  const docs = (files ?? []).filter((m) => !media.includes(m) && !voices.includes(m));
  const tile = Math.floor((width - 4) / 3);

  return (
    <ConvThemeProvider bubble={prefs.bubble}>
      <View style={{ flex: 1, backgroundColor: Colors.bg }}>
        <Stack.Screen options={{ title: 'Médias et fichiers', headerTintColor: theme.accent }} />
        <View style={{ padding: 16, paddingBottom: 8 }}>
          <Segmented
            value={tab}
            onChange={setTab}
            options={[
              { value: 'media', label: `Médias${files ? ` (${media.length})` : ''}` },
              { value: 'docs', label: `Fichiers${files ? ` (${docs.length})` : ''}` },
              { value: 'voice', label: `Vocaux${files ? ` (${voices.length})` : ''}` },
            ]}
          />
        </View>
        {error ? (
          <EmptyState icon="alert-circle-outline" title="Chargement impossible" text={error} />
        ) : !files ? (
          <ActivityIndicator style={{ marginTop: 24 }} color={theme.accent} />
        ) : tab === 'media' ? (
          <FlatList
            key="grid"
            data={media}
            numColumns={3}
            keyExtractor={(m) => m.id}
            columnWrapperStyle={{ gap: 2 }}
            contentContainerStyle={{ gap: 2, flexGrow: 1, paddingBottom: insets.bottom + 16 }}
            ListEmptyComponent={<EmptyState icon="images-outline" title="Aucune photo ni vidéo" text="Les photos et vidéos envoyées ici apparaîtront dans cet onglet." />}
            renderItem={({ item }) => {
              const uri = mediaUrl(item.fileUrl);
              const video = item.fileType?.startsWith('video/');
              return (
                <Pressable
                  onPress={() => uri && (video ? Linking.openURL(uri) : setViewer(uri))}
                  style={{ width: tile, height: tile, backgroundColor: Colors.hover }}
                  accessibilityLabel={video ? 'Ouvrir la vidéo' : 'Voir la photo'}
                >
                  {video ? (
                    <View style={styles.videoTile}>
                      <Icon name="play-circle" size={36} color={Colors.muted} />
                    </View>
                  ) : (
                    <Image source={{ uri }} style={{ width: tile, height: tile }} contentFit="cover" transition={120} />
                  )}
                </Pressable>
              );
            }}
          />
        ) : (
          <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 8, gap: 10, flexGrow: 1, paddingBottom: insets.bottom + 16 }}>
            {(tab === 'docs' ? docs : voices).length === 0 ? (
              <EmptyState
                icon={tab === 'docs' ? 'document-outline' : 'mic-outline'}
                title={tab === 'docs' ? 'Aucun fichier' : 'Aucun message vocal'}
                text={tab === 'docs' ? 'Les PDF et fichiers envoyés ici apparaîtront dans cet onglet.' : 'Les vocaux envoyés ici apparaîtront dans cet onglet.'}
              />
            ) : (
              (tab === 'docs' ? docs : voices).map((m) => {
                const uri = mediaUrl(m.fileUrl);
                return (
                  <View key={m.id} style={styles.item}>
                    {tab === 'voice' && uri ? (
                      <VoiceMessage url={uri} mine={false} fileType={m.fileType} />
                    ) : (
                      <Pressable
                        onPress={() => uri && Linking.openURL(uri)}
                        style={({ pressed }) => [styles.doc, pressed && { opacity: 0.7 }]}
                      >
                        <View style={[styles.docIcon, { backgroundColor: theme.soft }]}>
                          <Icon name="document-text-outline" size={22} color={theme.accent} />
                        </View>
                        <Text style={styles.docName} numberOfLines={2}>
                          {m.fileName || 'Fichier'}
                        </Text>
                        <Icon name="open-outline" size={18} color={Colors.faint} />
                      </Pressable>
                    )}
                    <Text style={styles.meta}>
                      {displayName(m.sender)} · {formatDayLabel(m.createdAt)}
                    </Text>
                  </View>
                );
              })
            )}
          </ScrollView>
        )}

        <Modal visible={!!viewer} transparent animationType="fade" onRequestClose={() => setViewer(null)}>
          <Pressable style={styles.viewer} onPress={() => setViewer(null)}>
            {viewer && <Image source={{ uri: viewer }} style={{ width: '100%', height: '80%' }} contentFit="contain" />}
            <Icon name="close" size={30} color="#fff" style={[styles.viewerClose, { top: insets.top + 12 }]} />
          </Pressable>
        </Modal>
      </View>
    </ConvThemeProvider>
  );
}

const styles = themedStyles(() => ({
  videoTile: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  item: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border2,
    padding: 12,
    gap: 6,
  },
  doc: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  docIcon: { width: 42, height: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  docName: { flex: 1, fontSize: 15, fontFamily: Fonts.semibold, color: Colors.text },
  meta: { fontSize: 12, fontFamily: Fonts.regular, color: Colors.faint },
  viewer: { flex: 1, backgroundColor: 'rgba(0,0,0,0.92)', alignItems: 'center', justifyContent: 'center' },
  viewerClose: { position: 'absolute', right: 18 },
}));
