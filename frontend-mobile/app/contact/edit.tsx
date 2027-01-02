import { useMemo, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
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
import { Icon } from '@/components/ui/icon';

import { Colors, Fonts, Radius, themedStyles } from '@/constants/theme';
import { authClient } from '@/lib/auth-client';
import { Wallpaper, makeConvTheme, themeLabel } from '@/lib/conv-theme';
import { displayName, otherParticipant } from '@/lib/format';
import { useChatStore } from '@/store/chat';
import { useConvPrefsStore, useConvPrefs } from '@/store/conv-prefs';

/**
 * Modifier un contact : surnom (visible par soi seul), et accès au thème de
 * la discussion (fond + couleur, écran « Thème de la discussion »).
 */
export default function EditContactScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const ready = useConvPrefsStore((s) => !!s.me);
  if (!ready) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator color={Colors.primaryText} />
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

  const prefs = useConvPrefs(id);
  const savedAlias = useConvPrefsStore((s) => (contact ? s.aliases[contact.id] : undefined)) ?? '';
  const [alias, setAlias] = useState(savedAlias);
  const [saving, setSaving] = useState(false);
  const theme = useMemo(() => makeConvTheme(prefs.bubble), [prefs.bubble]);
  const dirty = alias.trim() !== savedAlias;

  const save = async () => {
    if (!dirty || saving || !contact) return;
    setSaving(true);
    await useConvPrefsStore.getState().saveAlias(contact.id, alias);
    setSaving(false);
    router.back();
  };

  return (
    <View style={{ flex: 1, backgroundColor: Colors.bg }}>
      <Stack.Screen
        options={{
          title: 'Modifier',
          headerTintColor: theme.accent,
          headerLeft: () => (
            <Pressable onPress={() => router.back()} hitSlop={8} accessibilityRole="button">
              <Text style={[styles.headerAction, { color: theme.accent }]}>Annuler</Text>
            </Pressable>
          ),
        }}
      />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.page} keyboardShouldPersistTaps="handled">
          {/* Aperçu en direct */}
          <View style={styles.preview}>
            <Wallpaper value={prefs.wallpaper} />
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

          <Group title="Thème de la discussion" value={prefs.custom ? themeLabel(prefs.wallpaper, prefs.bubble) : 'Par défaut'}>
            <Pressable
              onPress={() => router.push({ pathname: '/chat-theme', params: { id } })}
              accessibilityRole="button"
              style={({ pressed }) => [styles.themeRow, pressed && { opacity: 0.8 }]}
            >
              <Icon name="color-palette-outline" size={20} color={theme.accent} />
              <Text style={styles.themeRowText}>Thèmes, couleur des messages et fond d’écran</Text>
              <Icon name="chevron-forward" size={18} color={Colors.faint} />
            </Pressable>
          </Group>
        </ScrollView>

        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
          <Pressable
            onPress={save}
            disabled={!dirty || saving}
            accessibilityRole="button"
            style={({ pressed }) => [
              styles.saveButton,
              { backgroundColor: theme.accent },
              !dirty && { opacity: 0.45 },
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
  themeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 52,
    paddingHorizontal: 14,
    borderRadius: Radius.md,
    backgroundColor: Colors.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border2,
  },
  themeRowText: { flex: 1, fontSize: 15, fontFamily: Fonts.regular, color: Colors.text },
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
