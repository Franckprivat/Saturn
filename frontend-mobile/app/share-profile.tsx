import { useCallback, useEffect, useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, Alert, AppState, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { router, Stack, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Clipboard from 'expo-clipboard';
import * as MediaLibrary from 'expo-media-library/legacy';
import { captureRef } from 'react-native-view-shot';
import {
  Check, Copy, Download, RefreshCw, RotateCcw, ScanLine, Send, Share2,
  type LucideIcon,
} from 'lucide-react-native';
import { Avatar } from '@/components/ui/avatar';
import { QrCode } from '@/components/profile/qr-code';
import { Colors, Fonts, Radius, themedStyles } from '@/constants/theme';
import { api } from '@/lib/api';
import type { ShareLink, ShareQr } from '@/lib/profile-share';
import { useSessionStore } from '@/store/session';

function formatLeft(s: number) {
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/**
 * « Partager mon profil » : QR code recréé à chaque ouverture et renouvelé
 * tout seul, lien permanent, et les autres façons de partager.
 */
export default function ShareProfileScreen() {
  const insets = useSafeAreaInsets();
  const profile = useSessionStore((s) => s.profile);
  const [link, setLink] = useState<ShareLink | null>(null);
  const [qr, setQr] = useState<ShareQr | null>(null);
  const [left, setLeft] = useState(0);
  const [loadingQr, setLoadingQr] = useState(false);
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const cardRef = useRef<ComponentRef<typeof View>>(null);
  const loadingRef = useRef(false);

  const newQr = useCallback(async () => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    setLoadingQr(true);
    try {
      setQr(await api<ShareQr>('/profile-share/qr', { method: 'POST' }));
    } catch (e) {
      Alert.alert('QR code', (e as Error).message);
    } finally {
      loadingRef.current = false;
      setLoadingQr(false);
    }
  }, []);

  // À chaque fois que l'écran s'affiche : un QR code tout neuf
  useFocusEffect(
    useCallback(() => {
      void newQr();
    }, [newQr]),
  );

  useEffect(() => {
    api<ShareLink>('/profile-share/me').then(setLink).catch(() => {});
  }, []);

  // Compte à rebours, puis nouveau code automatiquement quand l'appli est au premier plan
  useEffect(() => {
    if (!qr) return;
    const tick = () => {
      const s = Math.max(0, Math.round((new Date(qr.expiresAt).getTime() - Date.now()) / 1000));
      setLeft(s);
      if (s <= 5 && AppState.currentState === 'active') void newQr();
    };
    tick();
    const id = setInterval(tick, 1000);
    const sub = AppState.addEventListener('change', (st) => st === 'active' && tick());
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, [qr, newQr]);

  if (!profile) return null;
  const name = profile.nickname;
  const shareText = `Ajoute-moi sur Saturn : ${name}`;

  const copy = async () => {
    if (!link) return;
    await Clipboard.setStringAsync(link.url);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  const share = () => link && Share.share({ message: `${shareText}\n${link.url}`, url: link.url });

  const reset = () =>
    Alert.alert('Réinitialiser le lien ?', 'L’ancien lien et les QR codes déjà montrés ne marcheront plus.', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Réinitialiser',
        style: 'destructive',
        onPress: async () => {
          try {
            setLink(await api<ShareLink>('/profile-share/me/reset', { method: 'POST' }));
            await newQr();
          } catch (e) {
            Alert.alert('Erreur', (e as Error).message);
          }
        },
      },
    ]);

  const saveImage = async () => {
    if (!cardRef.current) return;
    setSaving(true);
    try {
      const perm = await MediaLibrary.requestPermissionsAsync(true);
      if (!perm.granted) {
        Alert.alert('Photos', 'Autorise Saturn à enregistrer dans tes photos, dans les réglages du téléphone.');
        return;
      }
      const uri = await captureRef(cardRef, { format: 'png', quality: 1, result: 'tmpfile' });
      await MediaLibrary.saveToLibraryAsync(uri);
      Alert.alert('Image enregistrée', 'Ta carte de profil est dans tes photos, prête pour une story.');
    } catch (e) {
      Alert.alert('Erreur', (e as Error).message || 'Impossible d’enregistrer l’image');
    } finally {
      setSaving(false);
    }
  };

  const progress = qr ? Math.min(1, left / qr.ttlSeconds) : 0;

  return (
    <ScrollView contentContainerStyle={[styles.container, { paddingBottom: insets.bottom + 24 }]}>
      <Stack.Screen options={{ title: 'Partager mon profil', presentation: 'modal' }} />

      <View style={styles.card}>
        <Text style={styles.hint}>Fais scanner ce code pour qu’on t’ajoute en ami sur Saturn.</Text>
        <View style={styles.qrBox}>
          {qr ? (
            <QrCode value={qr.url} size={232} color={Colors.text} />
          ) : (
            <View style={styles.qrPlaceholder}>
              <ActivityIndicator color={Colors.primaryText} />
            </View>
          )}
        </View>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${progress * 100}%` }]} />
        </View>
        <View style={styles.timerRow}>
          <Text style={styles.small}>{qr ? `Nouveau code dans ${formatLeft(left)}` : 'Création du code…'}</Text>
          <Pressable onPress={newQr} disabled={loadingQr} hitSlop={8} style={styles.inline}>
            <RefreshCw size={14} color={Colors.primaryText} />
            <Text style={styles.link}>Changer</Text>
          </Pressable>
        </View>
        <Text style={styles.faint}>
          Ce code change à chaque ouverture et expire au bout de quelques minutes : une capture d’écran ne sert plus
          après.
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.label}>TON LIEN</Text>
        <View style={styles.linkRow}>
          <Text style={styles.linkText} numberOfLines={1} selectable>
            {link?.url ?? 'Chargement…'}
          </Text>
          <Pressable onPress={copy} style={styles.copyBtn} accessibilityLabel="Copier le lien">
            {copied ? <Check size={18} color="#fff" /> : <Copy size={18} color="#fff" />}
          </Pressable>
        </View>
        <View style={styles.timerRow}>
          <Text style={[styles.faint, { flex: 1, textAlign: 'left' }]}>Ce lien ne change pas. Réinitialise-le s’il circule trop.</Text>
          <Pressable onPress={reset} style={styles.resetBtn}>
            <RotateCcw size={13} color={Colors.error} />
            <Text style={styles.resetText}>Réinitialiser</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.label}>PARTAGER AUTREMENT</Text>
        <View style={styles.grid}>
          <Tile icon={Share2} label="Partager…" onPress={share} />
          <Tile icon={Send} label="Dans une discussion" onPress={() => router.push('/send-profile')} />
          <Tile icon={Download} label={saving ? 'Enregistrement…' : 'Enregistrer l’image'} onPress={saveImage} />
          <Tile icon={ScanLine} label="Scanner un code" onPress={() => router.push('/scan')} />
        </View>
        <Text style={styles.faint}>L’image et les messages utilisent ton lien permanent, pour rester valables.</Text>
      </View>

      {/* Carte de profil pour l'image enregistrée : hors écran, au format story */}
      {link && (
        <View style={styles.offscreen} pointerEvents="none">
          <View ref={cardRef} collapsable={false} style={styles.story}>
            <Text style={styles.storyBrand}>Saturn</Text>
            <View style={styles.storyCard}>
              <View style={styles.storyAvatar}>
                <Avatar user={profile} size={120} />
              </View>
              <Text style={styles.storyName} numberOfLines={1}>{name}</Text>
              {profile.bio ? <Text style={styles.storyBio} numberOfLines={2}>{profile.bio}</Text> : null}
              <View style={{ marginTop: 20 }}>
                <QrCode value={link.url} size={260} color={Colors.text} />
              </View>
              <Text style={styles.storyCaption}>Scanne pour m’ajouter sur Saturn</Text>
            </View>
            <Text style={styles.storyLink}>{link.url.replace(/^https?:\/\//, '')}</Text>
          </View>
        </View>
      )}
    </ScrollView>
  );
}

function Tile({ icon: Icon, label, onPress }: { icon: LucideIcon; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.tile, pressed && { backgroundColor: Colors.active }]}>
      <Icon size={22} color={Colors.primaryText} />
      <Text style={styles.tileText}>{label}</Text>
    </Pressable>
  );
}

const styles = themedStyles(() => ({
  container: { padding: 16, gap: 14 },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border2,
    padding: 16,
    gap: 10,
  },
  hint: { fontSize: 14, fontFamily: Fonts.regular, color: Colors.muted, textAlign: 'center' },
  qrBox: {
    alignSelf: 'center',
    padding: 14,
    backgroundColor: '#fff',
    borderRadius: 24,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  qrPlaceholder: { width: 232, height: 232, alignItems: 'center', justifyContent: 'center' },
  progressTrack: { height: 4, borderRadius: 2, backgroundColor: Colors.hover, overflow: 'hidden', marginTop: 4 },
  progressFill: { height: 4, borderRadius: 2, backgroundColor: Colors.primary },
  timerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  small: { fontSize: 13, fontFamily: Fonts.regular, color: Colors.muted },
  link: { fontSize: 13, fontFamily: Fonts.bold, color: Colors.primaryText },
  faint: { fontSize: 12, fontFamily: Fonts.regular, color: Colors.faint, textAlign: 'center', lineHeight: 17 },
  label: { fontSize: 11, fontFamily: Fonts.bold, color: Colors.muted, letterSpacing: 1.2 },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  linkText: {
    flex: 1,
    fontSize: 14, fontFamily: Fonts.regular,
    color: Colors.text,
    backgroundColor: Colors.hover,
    borderRadius: Radius.md,
    paddingHorizontal: 12,
    paddingVertical: 11,
    overflow: 'hidden',
  },
  copyBtn: { backgroundColor: Colors.text, borderRadius: Radius.md, padding: 11 },
  resetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(179,38,30,0.1)',
    borderRadius: Radius.full,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  resetText: { fontSize: 12, fontFamily: Fonts.bold, color: Colors.error },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: {
    flexBasis: '48%',
    flexGrow: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: Colors.hover,
    borderRadius: Radius.lg,
    paddingVertical: 14,
    paddingHorizontal: 6,
  },
  tileText: { fontSize: 13, fontFamily: Fonts.semibold, color: Colors.text, textAlign: 'center' },
  offscreen: { position: 'absolute', left: -2000, top: 0 },
  story: {
    width: 360,
    height: 640,
    backgroundColor: Colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
  },
  storyBrand: { color: Colors.text, fontSize: 28, fontFamily: Fonts.headingBold, marginBottom: 56 },
  storyCard: {
    width: '100%',
    backgroundColor: '#fff',
    borderRadius: 28,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border2,
    alignItems: 'center',
    paddingTop: 70,
    paddingBottom: 26,
    paddingHorizontal: 20,
  },
  storyAvatar: { position: 'absolute', top: -60, borderRadius: 70, borderWidth: 6, borderColor: '#fff' },
  storyName: { fontSize: 26, fontFamily: Fonts.headingBold, color: Colors.text },
  storyBio: { fontSize: 14, fontFamily: Fonts.regular, color: Colors.muted, textAlign: 'center', marginTop: 6 },
  storyCaption: { fontSize: 14, fontFamily: Fonts.semibold, color: Colors.muted, marginTop: 16 },
  storyLink: { color: Colors.muted, fontSize: 13, fontFamily: Fonts.semibold, marginTop: 22 },
}));
