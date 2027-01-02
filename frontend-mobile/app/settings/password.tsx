import { useRef, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Switch, Text, View, type TextInputInstance } from 'react-native';
import { router, Stack } from 'expo-router';
import { Button, ErrorText, TextField } from '@/components/ui';
import { Colors, Fonts, Radius, themedStyles } from '@/constants/theme';
import { authClient } from '@/lib/auth-client';
import { PasswordRules } from '@/components/profile/password-rules';
import { passwordProblem } from '@/lib/credential-rules';

/** Changer de mot de passe, connecté, avec l'ancien (route better-auth /change-password). */
export default function ChangePasswordScreen() {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [revokeOthers, setRevokeOthers] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const nextRef = useRef<TextInputInstance>(null);
  const confirmRef = useRef<TextInputInstance>(null);
  const currentRef = useRef<TextInputInstance>(null);
  // Messages sous chaque champ, après un premier essai
  const [submitted, setSubmitted] = useState(false);
  const [currentServerError, setCurrentServerError] = useState<string | undefined>();
  const currentError = (submitted && !current ? 'Indique ton mot de passe actuel.' : undefined) || currentServerError;
  const nextError = submitted ? passwordProblem(next) ?? undefined : undefined;
  const confirmError = !confirm
    ? (submitted ? 'Retape ton nouveau mot de passe pour le confirmer.' : undefined)
    : confirm !== next ? 'Les deux mots de passe sont différents : vérifie les majuscules et les symboles.' : undefined;

  const submit = async () => {
    setError('');
    setSubmitted(true);
    if (!current) return currentRef.current?.focus();
    if (passwordProblem(next)) return nextRef.current?.focus();
    if (!confirm || next !== confirm) return confirmRef.current?.focus();
    setLoading(true);
    try {
      const { error: authError } = await authClient.changePassword({
        currentPassword: current,
        newPassword: next,
        revokeOtherSessions: revokeOthers,
      });
      if (authError) {
        if (authError.status === 400 || authError.code === 'INVALID_PASSWORD') {
          setCurrentServerError('Ce n’est pas ton mot de passe actuel. Vérifie les majuscules, ou déconnecte-toi et utilise « Mot de passe oublié ».');
          currentRef.current?.focus();
        } else {
          setError(authError.message || 'Le mot de passe n’a pas pu être changé. Réessaie dans un instant.');
        }
        return;
      }
      Alert.alert('Mot de passe changé', revokeOthers ? 'Tes autres appareils ont été déconnectés.' : undefined);
      router.back();
    } catch {
      setError('Impossible de joindre Saturn. Vérifie ta connexion à Internet, puis réessaie.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
      <Stack.Screen options={{ title: 'Mot de passe' }} />
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.card}>
          <TextField
            ref={currentRef}
            label="Mot de passe actuel"
            value={current}
            onChangeText={(v) => { setCurrent(v); setCurrentServerError(undefined); }}
            error={currentError}
            secureTextEntry
            autoComplete="current-password"
            textContentType="password"
            returnKeyType="next"
            onSubmitEditing={() => nextRef.current?.focus()}
          />
          <TextField
            ref={nextRef}
            label="Nouveau mot de passe"
            value={next}
            onChangeText={setNext}
            error={nextError}
            placeholder="10 caractères minimum"
            secureTextEntry
            autoComplete="new-password"
            textContentType="newPassword"
            returnKeyType="next"
            onSubmitEditing={() => confirmRef.current?.focus()}
          />
          <PasswordRules password={next} />
          <TextField
            ref={confirmRef}
            label="Confirmer le nouveau mot de passe"
            error={confirmError}
            value={confirm}
            onChangeText={setConfirm}
            secureTextEntry
            returnKeyType="go"
            onSubmitEditing={submit}
          />
        </View>
        <View style={[styles.card, styles.switchRow]}>
          <Text style={styles.switchLabel}>Déconnecter mes autres appareils</Text>
          <Switch value={revokeOthers} onValueChange={setRevokeOthers} trackColor={{ true: Colors.primary }} thumbColor="#fff" />
        </View>
        <ErrorText>{error}</ErrorText>
        <Button title="Changer le mot de passe" loading={loading} onPress={submit} />
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = themedStyles(() => ({
  container: { padding: 16, gap: 16, paddingBottom: 40 },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.xl,
    padding: 16,
    gap: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.border2,
  },
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  switchLabel: { flex: 1, fontSize: 16, fontFamily: Fonts.regular, color: Colors.text },
}));
