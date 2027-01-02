import { useMemo, useState, type ReactNode } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { Image } from 'expo-image';
import { Icon } from '@/components/ui/icon';
import { WallpaperAdjuster } from '@/components/chat/wallpaper-adjuster';
import { Colors, Fonts, Radius, themedStyles } from '@/constants/theme';
import { api, uploadFile } from '@/lib/api';
import { authClient } from '@/lib/auth-client';
import {
  BUBBLE_COLORS,
  CHAT_THEMES,
  SOLID_WALLPAPERS,
  WALLPAPER_PRESETS,
  Wallpaper,
  colorLabel,
  customWallpaperUri,
  defaultBubble,
  makeConvTheme,
  matchTheme,
  wallpaperTileStyle, readable } from '@/lib/conv-theme';
import { conversationTitle } from '@/lib/format';
import type { ConversationSettings, Profile } from '@/lib/types';
import { useChatStore } from '@/store/chat';
import { useSessionStore } from '@/store/session';

type Tab = 'themes' | 'color' | 'wallpaper';
type WallTab = 'illustrated' | 'solid' | 'photos';

/**
 * « Thème de la discussion », sur le modèle de WhatsApp : thèmes prêts à
 * l'emploi, couleur des messages et fond d'écran, avec aperçu en direct.
 * - `?id=<conversation>` : thème de cette discussion, pour soi seul.
 * - sans id : thème par défaut de toutes les discussions.
 */
export default function ChatThemeScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const insets = useSafeAreaInsets();
  const { data: session } = authClient.useSession();
  const conv = useChatStore((s) => (id ? s.conversations.find((c) => c.id === id) : undefined));
  const profile = useSessionStore((s) => s.profile);
  const defaults = { wallpaper: profile?.chatWallpaper ?? null, bubble: profile?.chatBubble ?? null };
  const perChat = !!id;
  const startWallpaper = perChat ? (conv?.mySettings?.themeWallpaper ?? null) : defaults.wallpaper;
  const startBubble = perChat ? (conv?.mySettings?.themeBubble ?? null) : defaults.bubble;

  const [followDefault, setFollowDefault] = useState(perChat && !startWallpaper && !startBubble);
  const [wallpaper, setWallpaper] = useState<string | null>(startWallpaper);
  const [bubble, setBubble] = useState<string | null>(startBubble);
  const [tab, setTab] = useState<Tab>('themes');
  const [wallTab, setWallTab] = useState<WallTab>(
    startWallpaper?.startsWith('color:') ? 'solid' : startWallpaper?.startsWith('url:') ? 'photos' : 'illustrated',
  );
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [gesturing, setGesturing] = useState(false);

  const shownWallpaper = followDefault ? defaults.wallpaper : wallpaper;
  const shownBubble = followDefault ? defaults.bubble : bubble;
  const theme = useMemo(() => makeConvTheme(shownBubble), [shownBubble]);
  const activeTheme = followDefault ? undefined : matchTheme(wallpaper, bubble);
  const customImage = customWallpaperUri(shownWallpaper);
  const title = conv ? conversationTitle(conv, session?.user?.id) : '';

  const pick = (patch: { wallpaper?: string | null; bubble?: string | null }) => {
    if (followDefault) {
      // On part du thème par défaut pour ne changer que ce qui est choisi
      setWallpaper(patch.wallpaper !== undefined ? patch.wallpaper : defaults.wallpaper);
      setBubble(patch.bubble !== undefined ? patch.bubble : defaults.bubble);
      setFollowDefault(false);
      return;
    }
    if (patch.wallpaper !== undefined) setWallpaper(patch.wallpaper);
    if (patch.bubble !== undefined) setBubble(patch.bubble);
  };

  const pickImage = async () => {
    try {
      const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
      const asset = !res.canceled ? res.assets[0] : undefined;
      if (!asset) return;
      setUploading(true);
      const type = asset.mimeType === 'image/png' || asset.mimeType === 'image/webp' ? asset.mimeType : 'image/jpeg';
      const uploaded = await uploadFile({ uri: asset.uri, name: asset.fileName || `fond.${type.split('/')[1]}`, type });
      pick({ wallpaper: `url:${uploaded.url}` });
    } catch (e) {
      Alert.alert('Image non importée', (e as Error).message);
    } finally {
      setUploading(false);
    }
  };

  const save = async (reset = false) => {
    if (saving) return;
    setSaving(true);
    const w = reset || followDefault ? null : wallpaper;
    const b = reset || followDefault ? null : bubble;
    try {
      if (id) {
        const mySettings = await api<ConversationSettings>(`/conversations/${id}/settings`, {
          method: 'PATCH',
          body: { themeWallpaper: w, themeBubble: b },
        });
        useChatStore.getState().patchConversation(id, { mySettings });
      } else {
        await api<Profile>('/users/me', { method: 'PATCH', body: { chatWallpaper: w, chatBubble: b } });
        const p = useSessionStore.getState().profile;
        if (p) useSessionStore.getState().setProfile({ ...p, chatWallpaper: w, chatBubble: b });
      }
      router.back();
    } catch (e) {
      Alert.alert('Thème non enregistré', (e as Error).message);
      setSaving(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: Colors.bg }}>
      <Stack.Screen
        options={{
          title: perChat ? 'Thème de la discussion' : 'Thème par défaut',
          headerTintColor: theme.accent,
          headerLeft: () => (
            <Pressable onPress={() => router.back()} hitSlop={8} accessibilityRole="button">
              <Text style={[styles.headerAction, { color: theme.accent }]}>Annuler</Text>
            </Pressable>
          ),
        }}
      />
      <ScrollView contentContainerStyle={styles.page} scrollEnabled={!gesturing}>
        {/* Aperçu en direct */}
        <View style={styles.preview}>
          <Wallpaper value={shownWallpaper} />
          <View style={styles.dayChip}>
            <Text style={styles.dayText}>Aujourd’hui</Text>
          </View>
          <View style={[styles.bubble, styles.bubbleOther]}>
            <Text style={styles.bubbleText}>Salut ! Tu as vu le nouveau thème ?</Text>
          </View>
          <View style={[styles.bubble, styles.bubbleMine, { backgroundColor: theme.accent, backgroundImage: theme.bubbleImage }]}>
            <Text style={[styles.bubbleText, { color: '#fff' }]}>
              Oui, il est superbe <Text style={styles.bubbleMeta}>17:35 ✓✓</Text>
            </Text>
          </View>
        </View>
        <Text style={styles.caption}>
          {perChat
            ? followDefault
              ? 'Cette discussion suit ton thème par défaut.'
              : `${title ? `Seulement pour ${title}` : 'Pour cette discussion'}, visible par toi seul.`
            : 'Pour toutes tes discussions, ici et sur le site.'}
        </Text>

        {/* Onglets */}
        <View style={styles.segment} accessibilityRole="tablist">
          {(
            [
              ['themes', 'Thèmes'],
              ['color', 'Couleur'],
              ['wallpaper', 'Fond d’écran'],
            ] as [Tab, string][]
          ).map(([t, label]) => (
            <Pressable
              key={t}
              onPress={() => setTab(t)}
              accessibilityRole="tab"
              accessibilityState={{ selected: tab === t }}
              style={[styles.segmentItem, tab === t && styles.segmentActive]}
            >
              <Text style={[styles.segmentText, tab === t && { color: Colors.text }]}>{label}</Text>
            </Pressable>
          ))}
        </View>

        {tab === 'themes' && (
          <View style={styles.grid}>
            {perChat && (
              <ThemeCard label="Par défaut" active={followDefault} accent={theme.accent} onPress={() => setFollowDefault(true)}
                wallpaper={defaults.wallpaper} bubble={defaults.bubble} />
            )}
            {CHAT_THEMES.map((t) => (
              <ThemeCard
                key={t.id}
                label={t.label}
                active={activeTheme?.id === t.id}
                accent={theme.accent}
                wallpaper={t.wallpaper}
                bubble={t.bubble}
                onPress={() => {
                  setFollowDefault(false);
                  setWallpaper(t.wallpaper);
                  setBubble(t.bubble);
                }}
              />
            ))}
          </View>
        )}

        {tab === 'color' && (
          <View style={{ gap: 10 }}>
            <Text style={styles.groupValue}>Messages : {colorLabel(shownBubble)}</Text>
            <View style={styles.swatches}>
              <Swatch label="Saturn" value={defaultBubble()} active={!followDefault && !bubble} onPress={() => pick({ bubble: null })} />
              {BUBBLE_COLORS.map((c) => (
                <Swatch
                  key={c.id}
                  label={c.label}
                  value={c.value}
                  active={!followDefault && bubble?.toUpperCase() === c.value.toUpperCase()}
                  onPress={() => pick({ bubble: c.value })}
                />
              ))}
            </View>
            <Text style={styles.hint}>Bulles, vocaux, micro et boutons prennent cette couleur.</Text>
          </View>
        )}

        {tab === 'wallpaper' && (
          <View style={{ gap: 12 }}>
            <View style={styles.chips}>
              {(
                [
                  ['illustrated', 'Illustrés'],
                  ['solid', 'Couleurs unies'],
                  ['photos', 'Mes photos'],
                ] as [WallTab, string][]
              ).map(([t, label]) => (
                <Pressable
                  key={t}
                  onPress={() => setWallTab(t)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: wallTab === t }}
                  style={[styles.chip, wallTab === t && { backgroundColor: theme.soft }]}
                >
                  <Text style={[styles.chipText, wallTab === t && { color: theme.accent }]}>{label}</Text>
                </Pressable>
              ))}
            </View>
            {wallTab === 'illustrated' && (
              <View style={styles.tiles}>
                <Tile label="Fond Saturn" active={!followDefault && !wallpaper} accent={theme.accent} onPress={() => pick({ wallpaper: null })}>
                  <Text style={styles.tileText}>Saturn</Text>
                </Tile>
                {WALLPAPER_PRESETS.map((p) => (
                  <Tile
                    key={p.id}
                    label={p.label}
                    active={!followDefault && wallpaper === `preset:${p.id}`}
                    accent={theme.accent}
                    style={wallpaperTileStyle(`preset:${p.id}`)}
                    onPress={() => pick({ wallpaper: `preset:${p.id}` })}
                  />
                ))}
              </View>
            )}
            {wallTab === 'solid' && (
              <View style={styles.tiles}>
                {SOLID_WALLPAPERS.map((w) => (
                  <Tile
                    key={w.color}
                    label={w.label}
                    active={!followDefault && wallpaper === `color:${w.color}`}
                    accent={theme.accent}
                    style={wallpaperTileStyle(`color:${w.color}`)}
                    onPress={() => pick({ wallpaper: `color:${w.color}` })}
                  />
                ))}
              </View>
            )}
            {wallTab === 'photos' && (
              <View style={{ gap: 12 }}>
                <Pressable onPress={pickImage} disabled={uploading} accessibilityRole="button" style={styles.photoButton}>
                  {customImage ? <Image source={{ uri: customImage }} style={styles.photoThumb} contentFit="cover" /> : null}
                  {uploading ? <ActivityIndicator color={theme.accent} /> : <Icon name="image-outline" size={20} color={Colors.text} />}
                  <Text style={styles.photoText}>{customImage ? 'Choisir une autre photo' : 'Choisir une photo'}</Text>
                </Pressable>
                {customImage && shownWallpaper && (
                  <WallpaperAdjuster value={shownWallpaper} onChange={(w) => pick({ wallpaper: w })} accent={theme.accent} onGesture={setGesturing} />
                )}
              </View>
            )}
          </View>
        )}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
        <Pressable onPress={() => save(true)} disabled={saving} accessibilityRole="button" style={styles.resetButton}>
          <Icon name="refresh-outline" size={17} color={Colors.text} />
          <Text style={styles.resetText}>Réinitialiser</Text>
        </Pressable>
        <Pressable
          onPress={() => save(false)}
          disabled={saving || uploading}
          accessibilityRole="button"
          style={({ pressed }) => [
            styles.saveButton,
            { backgroundColor: theme.accent, backgroundImage: theme.bubbleImage },
            (saving || uploading) && { opacity: 0.5 },
            pressed && { opacity: 0.85 },
          ]}
        >
          {saving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveText}>Appliquer le thème</Text>}
        </Pressable>
      </View>
    </View>
  );
}

function ThemeCard({ label, active, accent, wallpaper, bubble, onPress }: {
  label: string; active: boolean; accent: string; wallpaper: string | null; bubble: string | null; onPress: () => void;
}) {
  const t = makeConvTheme(bubble);
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ selected: active }} style={styles.themeCell}>
      <View style={[styles.themeCard, active && { borderWidth: 2.5, borderColor: accent }]}>
        <Wallpaper value={wallpaper} />
        <View style={[styles.miniBubble, { alignSelf: 'flex-start', width: '58%', backgroundColor: Colors.bubbleOther }]} />
        <View style={[styles.miniBubble, { alignSelf: 'flex-end', width: '46%', backgroundColor: t.accent, backgroundImage: t.bubbleImage }]} />
        {active && (
          <View style={[styles.tileCheck, { backgroundColor: accent }]}>
            <Icon name="checkmark" size={10} color="#fff" />
          </View>
        )}
      </View>
      <Text style={[styles.themeLabel, active && { color: Colors.text, fontFamily: Fonts.bold }]} numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

function Swatch({ label, value, active, onPress }: { label: string; value: string; active: boolean; onPress: () => void }) {
  // Même rendu que la bulle : une seule teinte, lisible sous le texte blanc
  const c1 = readable(value.split('|')[0], 4.5);
  const c2 = readable(value.split('|')[0], 7);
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

function Tile({ label, active, onPress, accent, style, children }: {
  label: string; active: boolean; onPress: () => void; accent: string; style?: object; children?: ReactNode;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      style={[styles.tile, style, active && { borderWidth: 2.5, borderColor: accent }]}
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
  page: { padding: 16, gap: 16, paddingBottom: 24 },
  headerAction: { fontSize: 16, fontFamily: Fonts.regular },
  preview: {
    height: 200,
    borderRadius: Radius.xl,
    overflow: 'hidden',
    backgroundColor: Colors.bg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border2,
    padding: 14,
    gap: 8,
    justifyContent: 'center',
  },
  dayChip: { alignSelf: 'center', paddingHorizontal: 10, paddingVertical: 3, borderRadius: 8, backgroundColor: Colors.surface },
  dayText: { fontSize: 11, fontFamily: Fonts.semibold, color: Colors.muted },
  bubble: { maxWidth: '78%', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 16 },
  bubbleOther: { alignSelf: 'flex-start', backgroundColor: Colors.bubbleOther, borderBottomLeftRadius: 4 },
  bubbleMine: { alignSelf: 'flex-end', borderBottomRightRadius: 4 },
  bubbleText: { fontSize: 14, fontFamily: Fonts.regular, color: Colors.text },
  bubbleMeta: { fontSize: 10, color: 'rgba(255,255,255,0.85)' },
  caption: { fontSize: 13, fontFamily: Fonts.regular, color: Colors.muted, textAlign: 'center', marginTop: -6 },
  segment: { flexDirection: 'row', padding: 3, borderRadius: Radius.lg, backgroundColor: Colors.hover },
  segmentItem: { flex: 1, paddingVertical: 9, borderRadius: Radius.md, alignItems: 'center' },
  segmentActive: { backgroundColor: Colors.surface },
  segmentText: { fontSize: 14, fontFamily: Fonts.semibold, color: Colors.muted },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  themeCell: { width: '30%', flexGrow: 1, maxWidth: '31.5%', gap: 6, alignItems: 'center' },
  themeCard: {
    width: '100%',
    aspectRatio: 3 / 4,
    borderRadius: Radius.md,
    overflow: 'hidden',
    backgroundColor: Colors.bg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border2,
    justifyContent: 'center',
    paddingHorizontal: 8,
    gap: 6,
  },
  miniBubble: { height: 11, borderRadius: 6 },
  themeLabel: { fontSize: 12, fontFamily: Fonts.semibold, color: Colors.muted },
  groupValue: { fontSize: 13, fontFamily: Fonts.semibold, color: Colors.text, paddingHorizontal: 2 },
  hint: { fontSize: 13, fontFamily: Fonts.regular, color: Colors.faint, paddingHorizontal: 2 },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  swatch: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: Colors.hover },
  chipText: { fontSize: 13, fontFamily: Fonts.semibold, color: Colors.muted },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tile: {
    width: 62,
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
  photoButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    minHeight: 52,
    borderRadius: Radius.lg,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: Colors.border2,
    backgroundColor: Colors.hover,
    paddingHorizontal: 12,
  },
  photoThumb: { width: 30, height: 40, borderRadius: 6 },
  photoText: { fontSize: 15, fontFamily: Fonts.semibold, color: Colors.text },
  footer: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 10,
    backgroundColor: Colors.bg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border2,
  },
  resetButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    height: 52,
    paddingHorizontal: 16,
    borderRadius: Radius.lg,
    backgroundColor: Colors.hover,
  },
  resetText: { fontSize: 15, fontFamily: Fonts.bold, color: Colors.text },
  saveButton: { flex: 1, height: 52, borderRadius: Radius.lg, alignItems: 'center', justifyContent: 'center' },
  saveText: { color: '#fff', fontSize: 17, fontFamily: Fonts.bold },
}));
