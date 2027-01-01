import { useMemo, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { Image } from 'expo-image';
import { Icon } from '@/components/icon';
import { WallpaperAdjuster } from '@/components/wallpaper-adjuster';

import { Colors, Fonts, Radius, themedStyles } from '@/constants/theme';
import { uploadFile } from '@/lib/api';
import { authClient } from '@/lib/auth-client';
import {
  BUBBLE_COLORS,
  defaultBubble,
  WALLPAPER_PRESETS,
  Wallpaper,
  customWallpaperUri,
  colorLabel,
  findPreset,
  makeConvTheme,
  wallpaperLabel,
} from '@/lib/conv-theme';
import { displayName, otherParticipant } from '@/lib/format';
import { useChatStore } from '@/store/chat';
import { useConvPrefsStore, useConvPrefs } from '@/store/conv-prefs';
import { useSessionStore } from '@/store/session';

/**
 * Personnalisation d'une discussion privée : surnom, couleur et fond.
 * Les choix restent en aperçu jusqu'au bouton « Mettre à jour ».
 */
export default function EditContactScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  // Le formulaire part des réglages enregistrés : on attend qu'ils soient lus
  useConvPrefs(id);
  const ready = useConvPrefsStore((s) => !!s.prefs[id]);
  if (!ready) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={Colors.primary} />
      </View>
    );
  }
  return <EditContactForm id={id} />;
}

function EditContactForm({ id }: { id: string }) {
  const insets = useSafeAreaInsets();
  const { data: session } = authClient.useSession();
  const conv = useChatStore((s) => s.conversations.find((c) => c.id === id));
  const contact = conv?.type === 'DM' ? otherParticipant(conv, session?.user?.id) : undefined;

  const savedPrefs = useConvPrefs(id);
  const savedAlias = useConvPrefsStore((s) => (contact ? s.aliases[contact.id] : undefined)) ?? '';
  const profileWallpaper = useSessionStore((s) => s.profile?.chatWallpaper ?? null);

  const [alias, setAlias] = useState(savedAlias);
  const [bubble, setBubble] = useState<string | undefined>(savedPrefs.bubble);
  const [wallpaper, setWallpaper] = useState<string | null | undefined>(savedPrefs.wallpaper);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const theme = useMemo(() => makeConvTheme(bubble), [bubble]);
  const dirty =
    alias.trim() !== savedAlias ||
    (bubble ?? '') !== (savedPrefs.bubble ?? '') ||
    (wallpaper ?? '') !== (savedPrefs.wallpaper ?? '');
  const customImage = customWallpaperUri(wallpaper);
  const [gesturing, setGesturing] = useState(false);

  const pickImage = async () => {
    try {
      const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
      const asset = !res.canceled ? res.assets[0] : undefined;
      if (!asset) return;
      setUploading(true);
      const type = asset.mimeType === 'image/png' || asset.mimeType === 'image/webp' ? asset.mimeType : 'image/jpeg';
      const uploaded = await uploadFile({
        uri: asset.uri,
        name: asset.fileName || `fond.${type.split('/')[1]}`,
        type,
      });
      setWallpaper(`url:${uploaded.url}`);
    } catch (e) {
      Alert.alert('Image non importée', (e as Error).message);
    } finally {
      setUploading(false);
    }
  };

  const save = async () => {
    if (!dirty || saving) return;
    setSaving(true);
    const store = useConvPrefsStore.getState();
    await store.savePrefs(id, { bubble, wallpaper });
    if (contact) await store.saveAlias(contact.id, alias);
    setSaving(false);
    router.back();
  };

  return (
    <View style={{ flex: 1, backgroundColor: Colors.bg }}>
      <Stack.Screen
        options={{
          title: contact ? 'Modifier' : 'Thème de la discussion',
          headerTintColor: theme.accent,
          headerLeft: () => (
            <Pressable onPress={() => router.back()} hitSlop={8} accessibilityRole="button">
              <Text style={[styles.headerAction, { color: theme.accent }]}>Annuler</Text>
            </Pressable>
          ),
        }}
      />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled" scrollEnabled={!gesturing}>
          {/* Aperçu en direct */}
          <View style={styles.preview}>
            <Wallpaper value={wallpaper ?? profileWallpaper} />
            <View style={[styles.bubble, styles.bubbleOther]}>
              <Text style={styles.bubbleText}>Salut, ça va ?</Text>
            </View>
            <View style={[styles.bubble, styles.bubbleMine, { backgroundColor: theme.accent, backgroundImage: theme.bubbleImage }]}>
              <Text style={[styles.bubbleText, { color: '#fff' }]}>Oui et toi ?</Text>
            </View>
            <View style={[styles.bubble, styles.bubbleMine, styles.voice, { backgroundColor: theme.accent, backgroundImage: theme.bubbleImage }]}>
              <Icon name="play" size={14} color="#fff" />
              <View style={styles.voiceWave}>
                {[0.4, 0.7, 1, 0.6, 0.85, 0.5, 0.75, 0.45, 0.9, 0.55].map((h, i) => (
                  <View key={i} style={[styles.voiceBar, { height: `${h * 100}%` }]} />
                ))}
              </View>
              <Text style={styles.voiceTime}>0:12</Text>
            </View>
            <View style={styles.previewComposer}>
              <View style={styles.previewInput} />
              <View style={[styles.previewMic, { backgroundColor: theme.accent }]}>
                <Icon name="mic" size={16} color="#fff" />
              </View>
            </View>
          </View>

          {contact && (
          <Group title="Surnom" hint="Visible seulement par toi.">
            <TextInput
              value={alias}
              onChangeText={setAlias}
              placeholder={contact ? displayName(contact) : 'Surnom'}
              placeholderTextColor={Colors.faint}
              style={styles.input}
              maxLength={40}
              returnKeyType="done"
            />
          </Group>
          )}

          <Group title="Couleur de la discussion" value={colorLabel(bubble)}>
            <View style={styles.swatches}>
              <Swatch label="Saturn" value={defaultBubble()} active={!bubble} onPress={() => setBubble(undefined)} />
              {BUBBLE_COLORS.map((c) => (
                <Swatch key={c.id} label={c.label} value={c.value} active={bubble === c.value} onPress={() => setBubble(c.value)} />
              ))}
            </View>
            <Text style={styles.hint}>Bulles, vocaux, micro et boutons prennent cette couleur.</Text>
          </Group>

          <Group title="Fond de la discussion" value={wallpaperLabel(wallpaper)}>
            <View style={styles.tiles}>
              <Tile label="Par défaut" active={!wallpaper} onPress={() => setWallpaper(undefined)} accent={theme.accent}>
                <Text style={styles.tileText}>Défaut</Text>
              </Tile>
              {WALLPAPER_PRESETS.map((p) => (
                <Tile
                  key={p.id}
                  label={p.label}
                  active={findPreset(wallpaper)?.id === p.id}
                  onPress={() => setWallpaper(`preset:${p.id}`)}
                  accent={theme.accent}
                  style={Colors.isDark ? { backgroundColor: Colors.bg, backgroundImage: p.dark } : { backgroundColor: p.color, backgroundImage: p.image }}
                />
              ))}
              <Tile
                label={customImage ? 'Changer l’image' : 'Importer une image'}
                active={!!customImage}
                onPress={pickImage}
                accent={theme.accent}
                dashed={!customImage}
              >
                {customImage && <Image source={{ uri: customImage }} style={StyleSheet.absoluteFill} contentFit="cover" />}
                {uploading ? (
                  <ActivityIndicator color={theme.accent} />
                ) : (
                  <Icon name={customImage ? 'create-outline' : 'add'} size={20} color={customImage ? '#fff' : Colors.muted} />
                )}
              </Tile>
            </View>
            {customImage && wallpaper && (
              <WallpaperAdjuster value={wallpaper} onChange={setWallpaper} accent={theme.accent} onGesture={setGesturing} />
            )}
          </Group>
        </ScrollView>

        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
          <Pressable
            onPress={save}
            disabled={!dirty || saving || uploading}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.saveButton,
              { backgroundColor: theme.accent },
              (!dirty || uploading) && { opacity: 0.45 },
              pressed && { opacity: 0.85 },
            ]}
          >
            {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveText}>Mettre à jour</Text>}
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

function Group({ title, value, hint, children }: { title: string; value?: string; hint?: string; children: ReactNode }) {
  return (
    <View style={{ gap: 10 }}>
      <View style={styles.groupHead}>
        <Text style={styles.groupTitle}>{title}</Text>
        {value ? <Text style={styles.groupValue}>{value}</Text> : null}
      </View>
      {children}
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

function Swatch({ label, value, active, onPress }: { label: string; value: string; active: boolean; onPress: () => void }) {
  const [c1, c2] = value.split('|');
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      style={[
        styles.swatch,
        { backgroundColor: c1, backgroundImage: `linear-gradient(135deg, ${c1}, ${c2})` },
        active && { borderWidth: 3, borderColor: Colors.surface, outlineWidth: 2, outlineColor: Colors.text, outlineStyle: 'solid' },
      ]}
    >
      {active && <Icon name="checkmark" size={18} color="#fff" />}
    </Pressable>
  );
}

function Tile({
  label,
  active,
  onPress,
  accent,
  style,
  dashed,
  children,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
  accent: string;
  style?: object;
  dashed?: boolean;
  children?: ReactNode;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      style={[
        styles.tile,
        style,
        dashed && { borderStyle: 'dashed', borderWidth: 1.5, borderColor: Colors.border2, backgroundColor: 'transparent' },
        active && { borderWidth: 2.5, borderColor: accent, borderStyle: 'solid' },
      ]}
    >
      {children}
      {active && (
        <View style={[styles.tileCheck, { backgroundColor: accent }]}>
          <Icon name="checkmark" size={10} color="#fff" />
        </View>
      )}
    </Pressable>
  );
}

const styles = themedStyles(() => ({
  page: { padding: 16, gap: 24, paddingBottom: 24 },
  headerAction: { fontSize: 16, fontFamily: Fonts.regular },
  preview: {
    height: 210,
    borderRadius: Radius.xl,
    overflow: 'hidden',
    backgroundColor: Colors.bg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border2,
    padding: 14,
    gap: 6,
    justifyContent: 'flex-end',
  },
  bubble: { maxWidth: '72%', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 16 },
  bubbleOther: { alignSelf: 'flex-start', backgroundColor: Colors.bubbleOther, borderBottomLeftRadius: 4 },
  bubbleMine: { alignSelf: 'flex-end', borderBottomRightRadius: 4 },
  bubbleText: { fontSize: 14, fontFamily: Fonts.regular, color: Colors.text },
  voice: { flexDirection: 'row', alignItems: 'center', gap: 8, width: 170 },
  voiceWave: { flex: 1, height: 16, flexDirection: 'row', alignItems: 'center', gap: 2 },
  voiceBar: { flex: 1, borderRadius: 1, backgroundColor: 'rgba(255,255,255,0.8)' },
  voiceTime: { fontSize: 11, fontFamily: Fonts.regular, color: 'rgba(255,255,255,0.85)' },
  previewComposer: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  previewInput: {
    flex: 1,
    height: 30,
    borderRadius: 15,
    backgroundColor: Colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border2,
  },
  previewMic: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  groupHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', paddingHorizontal: 2 },
  groupTitle: { fontSize: 13, fontFamily: Fonts.bold, color: Colors.muted, textTransform: 'uppercase', letterSpacing: 0.8 },
  groupValue: { fontSize: 13, fontFamily: Fonts.semibold, color: Colors.text },
  hint: { fontSize: 13, fontFamily: Fonts.regular, color: Colors.faint, paddingHorizontal: 2 },
  input: {
    minHeight: 48,
    backgroundColor: Colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border2,
    borderRadius: Radius.md,
    paddingHorizontal: 14,
    fontSize: 16, fontFamily: Fonts.regular,
    color: Colors.text,
  },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  swatch: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: {
    width: 58,
    aspectRatio: 3 / 4,
    borderRadius: Radius.md,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.bg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border2,
  },
  tileText: { fontSize: 10, fontFamily: Fonts.bold, color: Colors.muted },
  tileCheck: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footer: {
    paddingHorizontal: 16,
    paddingTop: 10,
    backgroundColor: Colors.bg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border2,
  },
  saveButton: { height: 52, borderRadius: Radius.lg, alignItems: 'center', justifyContent: 'center' },
  saveText: { color: '#fff', fontSize: 17, fontFamily: Fonts.bold },
}));
