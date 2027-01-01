import { useRef, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Switch, Text, View, type TextInputInstance } from 'react-native';
import { router, Stack } from 'expo-router';
import { Button, ErrorText, TextField } from '@/components/ui';
import { Colors, Fonts, Radius, themedStyles } from '@/constants/theme';
import { authClient } from '@/lib/auth-client';
import { PasswordRules } from '@/components/password-rules';
import { isStrongPassword } from '@/lib/credential-rules';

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

  const submit = async () => {
    setError('');
    if (!current) return setError('Renseigne ton mot de passe actuel.');
    if (!isStrongPassword(next)) return setError('Le nouveau mot de passe ne respecte pas toutes les règles.');
    if (next !== confirm) return setError('Les mots de passe ne correspondent pas.');
    setLoading(true);
    try {
      const { error: authError } = await authClient.changePassword({
        currentPassword: current,
        newPassword: next,
        revokeOtherSessions: revokeOthers,
      });
      if (authError) {
        setError(
          authError.status === 400 || authError.code === 'INVALID_PASSWORD'
            ? 'Mot de passe actuel incorrect.'
            : authError.message || 'Changement impossible.',
        );
        return;
      }
      Alert.alert('Mot de passe changé', revokeOthers ? 'Tes autres appareils ont été déconnectés.' : undefined);
      router.back();
    } catch {
      setError('Serveur injoignable. Vérifie ta connexion.');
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
            label="Mot de passe actuel"
            value={current}
            onChangeText={setCurrent}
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
