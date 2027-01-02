import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  ActivityIndicator, Alert, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, TextInput, View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon, type IconName } from '@/components/ui/icon';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui';
import { Colors, Fonts, Radius, themedStyles } from '@/constants/theme';
import { api } from '@/lib/api';
import type { Conversation } from '@/lib/types';
import { useChatStore } from '@/store/chat';
import { useChatExtrasStore } from '@/store/chat-extras';

/** Feuille qui monte du bas de l'écran, avec titre, sous-titre et contenu libre. */
export function BottomSheet({ visible, icon, title, subtitle, onClose, children }: {
  visible: boolean;
  icon?: IconName;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={styles.scrim} onPress={onClose}>
          <Pressable style={[styles.sheet, { paddingBottom: insets.bottom + 16 }]} onPress={() => {}}>
            <View style={styles.grabber} />
            <View style={styles.head}>
              {icon && (
                <View style={styles.headIcon}>
                  <Icon name={icon} size={20} color={Colors.primaryText} />
                </View>
              )}
              <View style={{ flex: 1 }}>
                <Text style={styles.title}>{title}</Text>
                {!!subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
              </View>
              <Pressable onPress={onClose} hitSlop={10} style={styles.close} accessibilityLabel="Fermer">
                <Icon name="close" size={20} color={Colors.text} />
              </Pressable>
            </View>
            {children}
          </Pressable>
        </Pressable>
      </KeyboardAvoidingView>
    </Modal>
  );
}

function CodeField({ value, onChange, placeholder, autoFocus, onSubmit }: {
  value: string; onChange: (v: string) => void; placeholder: string; autoFocus?: boolean; onSubmit?: () => void;
}) {
  return (
    <TextInput
      value={value}
      onChangeText={(t) => onChange(t.replace(/\D/g, '').slice(0, 8))}
      placeholder={placeholder}
      placeholderTextColor={Colors.faint}
      keyboardType="number-pad"
      secureTextEntry
      autoFocus={autoFocus}
      onSubmitEditing={onSubmit}
      accessibilityLabel={placeholder}
      style={[styles.code, !value && styles.codeEmpty]}
    />
  );
}

/**
 * Code secret des discussions verrouillées : le choisir (`create`) ou le
 * saisir pour ouvrir les discussions verrouillées (`verify`).
 */
export function LockCodeSheet({ visible, mode, onDone, onClose }: {
  visible: boolean; mode: 'create' | 'verify'; onDone: (code: string) => void; onClose: () => void;
}) {
  const { setLockCode, verifyLockCode } = useChatExtrasStore();
  const [code, setCode] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const valid = code.length >= 4 && (mode === 'verify' || code === confirm);

  const close = () => { setCode(''); setConfirm(''); setError(''); onClose(); };
  const submit = async () => {
    if (!valid || busy) return;
    setBusy(true);
    setError('');
    try {
      if (mode === 'verify') await verifyLockCode(code);
      else await setLockCode(code);
      const done = code;
      setCode('');
      setConfirm('');
      onDone(done);
    } catch (e) {
      setError((e as Error).message);
      setCode('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <BottomSheet visible={visible} icon="lock-closed-outline" onClose={close}
      title={mode === 'verify' ? 'Discussions verrouillées' : 'Choisis un code secret'}
      subtitle={mode === 'verify'
        ? 'Entre ton code secret pour afficher tes discussions verrouillées.'
        : 'Il protège tes discussions verrouillées, sur l’appli comme sur le site. 4 à 8 chiffres.'}>
      <View style={styles.body}>
        <CodeField value={code} onChange={setCode} placeholder="Code secret" autoFocus onSubmit={mode === 'verify' ? submit : undefined} />
        {mode === 'create' && <CodeField value={confirm} onChange={setConfirm} placeholder="Confirme le code" onSubmit={submit} />}
        {mode === 'create' && confirm.length >= 4 && confirm !== code && (
          <Text style={styles.error}>Les deux codes ne correspondent pas.</Text>
        )}
        {!!error && <Text style={styles.error}>{error}</Text>}
        <Button title={mode === 'verify' ? 'Déverrouiller' : 'Enregistrer le code'} onPress={submit} loading={busy} disabled={!valid} />
      </View>
    </BottomSheet>
  );
}

/** « Ajouter à une liste » : coche les listes de la discussion, ou en crée une. */
export function ListPickerSheet({ visible, conversationId, title, onClose }: {
  visible: boolean; conversationId?: string; title: string; onClose: () => void;
}) {
  const { lists, listsLoaded, loadLists, setInList, createList } = useChatExtrasStore();
  const [name, setName] = useState('');
  const [pending, setPending] = useState<string | null>(null);

  useEffect(() => {
    if (visible && !listsLoaded) loadLists().catch(() => {});
  }, [visible, listsLoaded, loadLists]);

  const toggle = async (listId: string, on: boolean) => {
    if (!conversationId) return;
    setPending(listId);
    try {
      await setInList(listId, conversationId, !on);
    } catch (e) {
      Alert.alert('Modification impossible', (e as Error).message);
    } finally {
      setPending(null);
    }
  };

  const create = async () => {
    if (!name.trim()) return;
    setPending('new');
    try {
      await createList(name.trim(), conversationId ? [conversationId] : undefined);
      setName('');
      if (!conversationId) onClose();
    } catch (e) {
      Alert.alert('Création impossible', (e as Error).message);
    } finally {
      setPending(null);
    }
  };

  return (
    <BottomSheet visible={visible} icon="list-outline" onClose={onClose}
      title={conversationId ? 'Ajouter à une liste' : 'Nouvelle liste'}
      subtitle={conversationId ? title : 'Regroupe des discussions (Famille, Travail…) pour les retrouver d’un geste.'}>
      <View style={styles.newList}>
        <TextInput
          value={name}
          onChangeText={(t) => setName(t.slice(0, 40))}
          placeholder="Nom d’une nouvelle liste"
          placeholderTextColor={Colors.faint}
          onSubmitEditing={create}
          returnKeyType="done"
          style={styles.input}
        />
        <Pressable onPress={create} disabled={!name.trim() || pending === 'new'} accessibilityLabel="Créer la liste"
          style={[styles.addBtn, (!name.trim() || pending === 'new') && { opacity: 0.4 }]}>
          <Icon name="add" size={22} color="#fff" />
        </Pressable>
      </View>
      {conversationId && (
        <ScrollView style={{ maxHeight: 320 }} contentContainerStyle={{ paddingBottom: 4 }}>
          {!listsLoaded && <ActivityIndicator color={Colors.primaryText} style={{ marginVertical: 16 }} />}
          {lists.map((l) => {
            const on = l.conversationIds.includes(conversationId);
            return (
              <Pressable key={l.id} onPress={() => toggle(l.id, on)} disabled={pending === l.id}
                accessibilityRole="checkbox" accessibilityState={{ checked: on }}
                style={({ pressed }) => [styles.item, pressed && { backgroundColor: Colors.hover }]}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.itemText} numberOfLines={1}>{l.name}</Text>
                  <Text style={styles.itemSub}>
                    {l.conversationIds.length} discussion{l.conversationIds.length > 1 ? 's' : ''}
                  </Text>
                </View>
                <View style={[styles.check, on && styles.checkOn]}>
                  {on && <Icon name="checkmark" size={15} color="#fff" />}
                </View>
              </Pressable>
            );
          })}
        </ScrollView>
      )}
    </BottomSheet>
  );
}

/** « Ajouter au groupe » : groupes que j'administre et dont le contact ne fait pas partie. */
export function AddToGroupSheet({ visible, contactId, contactName, myId, onClose }: {
  visible: boolean; contactId: string; contactName: string; myId?: string; onClose: () => void;
}) {
  const conversations = useChatStore((s) => s.conversations);
  const patchConversation = useChatStore((s) => s.patchConversation);
  const [adding, setAdding] = useState<string | null>(null);
  const groups = useMemo(() => conversations.filter((c) =>
    c.type === 'GROUP'
    && c.participants.some((p) => p.user.id === myId && p.role === 'ADMIN')
    && !c.participants.some((p) => p.user.id === contactId),
  ), [conversations, myId, contactId]);

  const add = async (g: Conversation) => {
    setAdding(g.id);
    try {
      const conv = await api<Conversation>(`/conversations/${g.id}/members`, { method: 'POST', body: { memberIds: [contactId] } });
      if (conv?.participants) patchConversation(g.id, { participants: conv.participants });
      onClose();
      Alert.alert('Membre ajouté', `${contactName} fait maintenant partie de « ${g.name || 'Groupe'} ».`);
    } catch (e) {
      Alert.alert('Ajout impossible', (e as Error).message);
    } finally {
      setAdding(null);
    }
  };

  return (
    <BottomSheet visible={visible} icon="person-add-outline" title="Ajouter au groupe"
      subtitle={`Choisis un groupe où ajouter ${contactName}.`} onClose={onClose}>
      {groups.length === 0 ? (
        <Text style={styles.empty}>
          Aucun groupe disponible : il faut en être administrateur, et {contactName} ne doit pas déjà en faire partie.
        </Text>
      ) : (
        <ScrollView style={{ maxHeight: 360 }}>
          {groups.map((g) => (
            <Pressable key={g.id} onPress={() => add(g)} disabled={!!adding}
              style={({ pressed }) => [styles.item, pressed && { backgroundColor: Colors.hover }]}>
              <Avatar name={g.name || 'Groupe'} image={g.image} size={42} />
              <View style={{ flex: 1 }}>
                <Text style={styles.itemText} numberOfLines={1}>{g.name || 'Groupe'}</Text>
                <Text style={styles.itemSub}>{g.participants.length} membres</Text>
              </View>
              {adding === g.id ? <ActivityIndicator color={Colors.primaryText} /> : <Icon name="add" size={22} color={Colors.primaryText} />}
            </Pressable>
          ))}
        </ScrollView>
      )}
    </BottomSheet>
  );
}

const styles = themedStyles(() => ({
  scrim: { flex: 1, backgroundColor: Colors.scrim, justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: Colors.bg,
    borderTopLeftRadius: Radius.xl,
    borderTopRightRadius: Radius.xl,
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  grabber: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: Colors.border2, marginBottom: 12 },
  head: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: 14 },
  headIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: Colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
  close: { width: 34, height: 34, borderRadius: 17, backgroundColor: Colors.hover, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 18, fontFamily: Fonts.bold, color: Colors.text },
  subtitle: { fontSize: 14, fontFamily: Fonts.regular, color: Colors.muted, marginTop: 3, lineHeight: 19 },
  body: { gap: 12 },
  code: {
    height: 56,
    borderRadius: Radius.lg,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border2,
    textAlign: 'center',
    fontSize: 26,
    letterSpacing: 10,
    fontFamily: Fonts.bold,
    color: Colors.text,
  },
  codeEmpty: { fontSize: 16, letterSpacing: 0, fontFamily: Fonts.medium },
  error: { color: Colors.error, fontSize: 13, fontFamily: Fonts.medium, textAlign: 'center' },
  newList: { flexDirection: 'row', gap: 10, marginBottom: 8 },
  input: {
    flex: 1,
    height: 48,
    borderRadius: Radius.lg,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border2,
    paddingHorizontal: 14,
    fontSize: 15,
    fontFamily: Fonts.regular,
    color: Colors.text,
  },
  addBtn: { width: 48, height: 48, borderRadius: 24, backgroundColor: Colors.primary, alignItems: 'center', justifyContent: 'center' },
  item: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: 6, borderRadius: Radius.md },
  itemText: { fontSize: 16, fontFamily: Fonts.medium, color: Colors.text },
  itemSub: { fontSize: 13, fontFamily: Fonts.regular, color: Colors.faint, marginTop: 1 },
  check: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: Colors.border2, alignItems: 'center', justifyContent: 'center' },
  checkOn: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  empty: { fontSize: 14, fontFamily: Fonts.regular, color: Colors.muted, textAlign: 'center', paddingVertical: 20, lineHeight: 20 },
}));
