import { useCallback, useEffect, useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '@/components/ui/icon';
import { Colors, Fonts, Radius, themedStyles } from '@/constants/theme';
import { api } from '@/lib/api';
import { useConvTheme } from '@/lib/conv-theme';
import { getSocket } from '@/lib/socket';
import type { ScheduledMessage } from '@/lib/types';

/** « aujourd'hui à 20:00 », « demain à 09:00 », « lun. 6 janv. à 09:00 » */
export function formatSendAt(iso: string) {
  const d = new Date(iso);
  const now = new Date();
  const time = d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  if (d.toDateString() === now.toDateString()) return `aujourd'hui à ${time}`;
  if (d.toDateString() === tomorrow.toDateString()) return `demain à ${time}`;
  return `${d.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })} à ${time}`;
}

function quickChoices() {
  const now = new Date();
  const inHour = new Date(now.getTime() + 3600_000);
  inHour.setSeconds(0, 0);
  const tonight = new Date(now);
  tonight.setHours(20, 0, 0, 0);
  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  tomorrow.setHours(9, 0, 0, 0);
  return [
    { label: 'Dans 1 heure', date: inHour },
    ...(tonight.getTime() - now.getTime() > 30 * 60_000 ? [{ label: 'Ce soir, 20:00', date: tonight }] : []),
    { label: 'Demain, 09:00', date: tomorrow },
  ];
}

/**
 * Choix de l'heure d'envoi (appui long sur « Envoyer », comme Telegram) :
 * raccourcis, ou un jour de la semaine et une heure réglée au quart d'heure.
 */
const nowMs = () => Date.now();

export function ScheduleSheet({ visible, content, onClose, onSchedule }: {
  visible: boolean;
  content: string;
  onClose: () => void;
  onSchedule: (date: Date) => Promise<void>;
}) {
  const insets = useSafeAreaInsets();
  const theme = useConvTheme();
  const [day, setDay] = useState(0);
  const [minutes, setMinutes] = useState(() => {
    const d = new Date(Date.now() + 3600_000);
    return d.getHours() * 60 + Math.ceil(d.getMinutes() / 15) * 15;
  });
  const [saving, setSaving] = useState(false);

  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i);
    return {
      i,
      label: i === 0 ? "Aujourd'hui" : i === 1 ? 'Demain' : d.toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric' }),
    };
  });
  const custom = new Date();
  custom.setDate(custom.getDate() + day);
  custom.setHours(0, minutes, 0, 0);
  const hh = String(Math.floor((minutes % 1440) / 60)).padStart(2, '0');
  const mm = String(minutes % 60).padStart(2, '0');
  const step = (delta: number) => setMinutes((m) => (m + delta + 1440) % 1440);

  const go = async (date: Date) => {
    if (date.getTime() < nowMs() + 60_000) {
      Alert.alert('Heure passée', "Choisis une heure d'envoi dans le futur.");
      return;
    }
    setSaving(true);
    try {
      await onSchedule(date);
      onClose();
    } catch (e) {
      Alert.alert('Programmation impossible', (e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.scrim} onPress={onClose}>
        <Pressable style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]} onPress={() => {}}>
          <View style={styles.grabber} />
          <Text style={styles.title}>Programmer l&apos;envoi</Text>
          <Text style={styles.preview} numberOfLines={2}>{content}</Text>

          {quickChoices().map((c) => (
            <Pressable key={c.label} disabled={saving} onPress={() => go(c.date)}
              style={({ pressed }) => [styles.quick, pressed && { backgroundColor: Colors.hover }]}>
              <Icon name="time-outline" size={20} color={theme.accent} />
              <Text style={styles.quickText}>{c.label}</Text>
            </Pressable>
          ))}

          <Text style={styles.label}>Autre moment</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {days.map((d) => (
              <Pressable key={d.i} onPress={() => setDay(d.i)}
                style={[styles.chip, day === d.i && { backgroundColor: theme.accent, borderColor: theme.accent }]}>
                <Text style={[styles.chipText, day === d.i && { color: '#fff' }]}>{d.label}</Text>
              </Pressable>
            ))}
          </ScrollView>
          <View style={styles.timeRow}>
            <Pressable onPress={() => step(-15)} style={styles.stepBtn} accessibilityLabel="15 minutes plus tôt">
              <Icon name="remove" size={22} color={Colors.text} />
            </Pressable>
            <Text style={styles.time}>{hh}:{mm}</Text>
            <Pressable onPress={() => step(15)} style={styles.stepBtn} accessibilityLabel="15 minutes plus tard">
              <Icon name="add" size={22} color={Colors.text} />
            </Pressable>
          </View>
          <Pressable disabled={saving} onPress={() => go(custom)}
            style={[styles.confirm, { backgroundColor: theme.accent }, saving && { opacity: 0.6 }]}>
            <Text style={styles.confirmText}>Programmer pour {formatSendAt(custom.toISOString())}</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

/** Mes messages programmés de la discussion, tenus à jour par le temps réel. */
export function useScheduled(conversationId: string, enabled: boolean) {
  const [items, setItems] = useState<ScheduledMessage[]>([]);
  const refresh = useCallback(() => {
    if (!enabled) return;
    api<ScheduledMessage[]>(`/conversations/${conversationId}/messages/scheduled`)
      .then((r) => setItems(r ?? []))
      .catch(() => {});
  }, [conversationId, enabled]);
  useEffect(refresh, [refresh]);

  useEffect(() => {
    const socket = getSocket();
    if (!socket || !enabled) return;
    const drop = ({ id }: { id: string }) => setItems((prev) => prev.filter((m) => m.id !== id));
    const failed = (p: { id: string }) => {
      drop(p);
      Alert.alert('Message programmé', "Un message programmé n'a pas pu être envoyé.");
    };
    socket.on('scheduled_sent', drop);
    socket.on('scheduled_failed', failed);
    return () => {
      socket.off('scheduled_sent', drop);
      socket.off('scheduled_failed', failed);
    };
  }, [enabled]);

  const schedule = async (content: string, date: Date, replyToId?: string) => {
    const m = await api<ScheduledMessage>(`/conversations/${conversationId}/messages/scheduled`, {
      method: 'POST',
      body: { content, sendAt: date.toISOString(), ...(replyToId ? { replyToId } : {}) },
    });
    setItems((prev) => [...prev, m].sort((a, b) => a.sendAt.localeCompare(b.sendAt)));
    return m;
  };
  const cancel = async (id: string) => {
    await api(`/conversations/${conversationId}/messages/scheduled/${id}`, { method: 'DELETE' });
    setItems((prev) => prev.filter((m) => m.id !== id));
  };
  return { items, schedule, cancel };
}

/** Bandeau « N messages programmés » au-dessus de la zone de saisie. */
export function ScheduledBar({ items, onCancel }: { items: ScheduledMessage[]; onCancel: (id: string) => void }) {
  const theme = useConvTheme();
  const [open, setOpen] = useState(false);
  if (!items.length) return null;
  return (
    <View style={styles.bar}>
      <Pressable onPress={() => setOpen((v) => !v)} style={styles.barHead} accessibilityState={{ expanded: open }}>
        <Icon name="time-outline" size={16} color={theme.accent} />
        <Text style={[styles.barTitle, { color: theme.accent }]} numberOfLines={1}>
          {items.length > 1 ? `${items.length} messages programmés` : `1 message programmé, ${formatSendAt(items[0].sendAt)}`}
        </Text>
        <Icon name={open ? 'chevron-down' : 'chevron-up'} size={18} color={Colors.muted} />
      </Pressable>
      {open &&
        items.map((m) => (
          <View key={m.id} style={styles.barItem}>
            <View style={{ flex: 1 }}>
              <Text style={styles.barText} numberOfLines={1}>{m.content}</Text>
              <Text style={styles.barMeta}>Envoi {formatSendAt(m.sendAt)}</Text>
            </View>
            <Pressable
              hitSlop={10}
              accessibilityLabel="Annuler l'envoi"
              onPress={() =>
                Alert.alert("Annuler l'envoi ?", m.content.slice(0, 80), [
                  { text: 'Garder', style: 'cancel' },
                  { text: "Annuler l'envoi", style: 'destructive', onPress: () => onCancel(m.id) },
                ])
              }
            >
              <Icon name="trash-outline" size={20} color={Colors.error} />
            </Pressable>
          </View>
        ))}
    </View>
  );
}

const styles = themedStyles(() => ({
  scrim: { flex: 1, backgroundColor: Colors.scrim, justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: Colors.bg,
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    paddingHorizontal: 18,
    paddingTop: 8,
  },
  grabber: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: Colors.border2, marginBottom: 12 },
  title: { fontSize: 18, fontFamily: Fonts.bold, color: Colors.text },
  preview: {
    marginTop: 8,
    marginBottom: 10,
    padding: 10,
    borderRadius: Radius.md,
    backgroundColor: Colors.surface,
    color: Colors.muted,
    fontSize: 14,
    fontFamily: Fonts.regular,
  },
  quick: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 6, borderRadius: Radius.md },
  quickText: { fontSize: 16, fontFamily: Fonts.medium, color: Colors.text },
  label: { fontSize: 13, fontFamily: Fonts.semibold, color: Colors.muted, marginTop: 12, marginBottom: 8 },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: Radius.full,
    borderWidth: 1,
    borderColor: Colors.border2,
    backgroundColor: Colors.surface,
  },
  chipText: { fontSize: 14, fontFamily: Fonts.medium, color: Colors.text },
  timeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 24, marginVertical: 14 },
  stepBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  time: { fontSize: 32, fontFamily: Fonts.bold, color: Colors.text, minWidth: 110, textAlign: 'center' },
  confirm: { borderRadius: Radius.lg, paddingVertical: 14, alignItems: 'center' },
  confirmText: { color: '#fff', fontSize: 16, fontFamily: Fonts.bold },
  bar: {
    marginHorizontal: 10,
    marginBottom: 6,
    borderRadius: Radius.lg,
    backgroundColor: Colors.glass,
    borderWidth: 1,
    borderColor: Colors.border2,
    overflow: 'hidden',
  },
  barHead: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 10 },
  barTitle: { flex: 1, fontSize: 14, fontFamily: Fonts.semibold },
  barItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  barText: { fontSize: 14, fontFamily: Fonts.regular, color: Colors.text },
  barMeta: { fontSize: 12, fontFamily: Fonts.regular, color: Colors.faint },
}));
