import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Switch, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '@/components/ui/icon';
import { Colors, Fonts, Radius, themedStyles } from '@/constants/theme';
import { useConvTheme } from '@/lib/conv-theme';

const MAX_OPTIONS = 12;

interface Props {
  visible: boolean;
  onClose: () => void;
  /** Renvoie un message d'erreur, ou null si le sondage est parti. */
  onSend: (poll: { question: string; options: string[]; multiple: boolean }) => Promise<string | null>;
}

/** Création d'un sondage : question, options et choix multiples (comme WhatsApp). */
export function PollComposer({ visible, onClose, onSend }: Props) {
  const insets = useSafeAreaInsets();
  const theme = useConvTheme();
  const [question, setQuestion] = useState('');
  const [options, setOptions] = useState(['', '']);
  const [multiple, setMultiple] = useState(false);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);

  const filled = options.map((o) => o.trim()).filter(Boolean);
  const canSend = !!question.trim() && new Set(filled.map((o) => o.toLowerCase())).size >= 2;

  const reset = () => { setQuestion(''); setOptions(['', '']); setMultiple(false); setError(''); };
  const close = () => { reset(); onClose(); };

  const setOption = (i: number, value: string) =>
    setOptions((prev) => {
      const next = prev.map((o, j) => (j === i ? value : o));
      if (i === next.length - 1 && value.trim() && next.length < MAX_OPTIONS) next.push('');
      return next;
    });

  const submit = async () => {
    if (!canSend || sending) return;
    setSending(true);
    setError('');
    const err = await onSend({ question: question.trim(), options: filled, multiple });
    setSending(false);
    if (err) setError(err);
    else close();
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={close}>
      <KeyboardAvoidingView style={{ flex: 1, backgroundColor: Colors.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={[styles.header, { paddingTop: Platform.OS === 'ios' ? 14 : insets.top + 10 }]}>
          <Pressable onPress={close} hitSlop={10} accessibilityLabel="Annuler">
            <Text style={styles.cancel}>Annuler</Text>
          </Pressable>
          <Text style={styles.title}>Créer un sondage</Text>
          <Pressable onPress={submit} disabled={!canSend || sending} hitSlop={10} accessibilityLabel="Envoyer le sondage">
            <Text style={[styles.send, { color: theme.accent }, (!canSend || sending) && { opacity: 0.4 }]}>
              {sending ? 'Envoi…' : 'Envoyer'}
            </Text>
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 24 }} keyboardShouldPersistTaps="handled">
          <Text style={styles.label}>Question</Text>
          <TextInput value={question} onChangeText={setQuestion} placeholder="Pose ta question" placeholderTextColor={Colors.faint}
            style={styles.input} maxLength={200} autoFocus />

          <Text style={[styles.label, { marginTop: 18 }]}>Options</Text>
          {options.map((o, i) => (
            <View key={i} style={styles.optionRow}>
              <TextInput value={o} onChangeText={(v) => setOption(i, v)} placeholder={`Option ${i + 1}`}
                placeholderTextColor={Colors.faint} style={[styles.input, { flex: 1 }]} maxLength={100} />
              {options.length > 2 && (
                <Pressable onPress={() => setOptions((prev) => prev.filter((_, j) => j !== i))} hitSlop={8}
                  accessibilityLabel={`Retirer l'option ${i + 1}`}>
                  <Icon name="trash-outline" size={20} color={Colors.faint} />
                </Pressable>
              )}
            </View>
          ))}

          <View style={styles.switchRow}>
            <Text style={styles.switchText}>Autoriser plusieurs réponses</Text>
            <Switch value={multiple} onValueChange={setMultiple} trackColor={{ true: theme.accent, false: Colors.border2 }} thumbColor="#fff" />
          </View>
          {!!error && <Text style={styles.error}>{error}</Text>}
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = themedStyles(() => ({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  title: { fontSize: 17, fontFamily: Fonts.bold, color: Colors.text },
  cancel: { fontSize: 16, fontFamily: Fonts.regular, color: Colors.muted },
  send: { fontSize: 16, fontFamily: Fonts.bold },
  label: { fontSize: 13, fontFamily: Fonts.semibold, color: Colors.muted, marginBottom: 6 },
  input: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border2,
    borderRadius: Radius.md,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    fontFamily: Fonts.regular,
    color: Colors.text,
  },
  optionRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
  switchRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 18 },
  switchText: { fontSize: 16, fontFamily: Fonts.regular, color: Colors.text },
  error: { marginTop: 12, fontSize: 14, fontFamily: Fonts.regular, color: Colors.error },
}));
