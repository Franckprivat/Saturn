import { useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View, type TextInputInstance } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { Icon } from '@/components/icon';
import { Button, ErrorText, TextField } from '@/components/ui';
import { Colors, Fonts, themedStyles } from '@/constants/theme';
import { authClient } from '@/lib/auth-client';
import { PasswordRules } from '@/components/password-rules';
import { isStrongPassword } from '@/lib/credential-rules';

/**
 * « Nouveau mot de passe », ouvert par le lien de l'e-mail de réinitialisation.
 * Le serveur y ajoute ?token=… (ou ?error=INVALID_TOKEN si le lien a expiré).
 */
export default function ResetPasswordScreen() {
  const { token, error: linkError } = useLocalSearchParams<{ token?: string; error?: string }>();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState('');
  const confirmRef = useRef<TextInputInstance>(null);

  const leave = () => (router.canGoBack() ? router.back() : router.replace('/'));

  const submit = async () => {
    setError('');
    if (!isStrongPassword(password)) {
      setError('Le mot de passe ne respecte pas toutes les règles.');
      return;
    }
    if (password !== confirm) {
      setError('Les mots de passe ne correspondent pas.');
      return;
    }
    setLoading(true);
    try {
      const { error: authError } = await authClient.resetPassword({ newPassword: password, token: token! });
      if (authError) {
        setError('Ce lien a expiré ou a déjà servi. Demande-en un nouveau.');
        return;
      }
      setDone(true);
    } catch {
      setError('Serveur injoignable. Vérifie ta connexion.');
    } finally {
      setLoading(false);
    }
  };

  const invalid = !token || !!linkError;

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
      <Stack.Screen options={{ title: 'Nouveau mot de passe' }} />
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <View style={styles.iconWrap}>
            <Icon
              name={done ? 'checkmark-circle' : invalid ? 'alert-circle-outline' : 'shield-checkmark-outline'}
              size={30}
              color={done ? Colors.success : invalid ? Colors.error : Colors.primary}
            />
          </View>
          <Text style={styles.title}>
            {done ? 'Mot de passe changé' : invalid ? 'Lien invalide' : 'Choisis un nouveau mot de passe'}
          </Text>
          <Text style={styles.subtitle}>
            {done
              ? 'Tu peux maintenant te connecter avec ton nouveau mot de passe.'
              : invalid
                ? 'Ce lien a expiré ou a déjà servi. Demande un nouveau lien depuis l’écran de connexion.'
                : 'Au moins 10 caractères, avec majuscule, minuscule, chiffre et symbole.'}
          </Text>
        </View>

        {done ? (
          <Button title="Se connecter" onPress={leave} />
        ) : invalid ? (
          <View style={{ gap: 10 }}>
            <Button title="Demander un nouveau lien" onPress={() => router.replace('/forgot-password')} />
            <Button title="Retour" variant="ghost" onPress={leave} />
          </View>
        ) : (
          <View style={{ gap: 14 }}>
            <TextField
              label="Nouveau mot de passe"
              value={password}
              onChangeText={setPassword}
              placeholder="10 caractères minimum"
              secureTextEntry
              autoComplete="new-password"
              textContentType="newPassword"
              returnKeyType="next"
              onSubmitEditing={() => confirmRef.current?.focus()}
            />
            <PasswordRules password={password} />
            <TextField
              ref={confirmRef}
              label="Confirmer le mot de passe"
              value={confirm}
              onChangeText={setConfirm}
              placeholder="••••••••"
              secureTextEntry
              returnKeyType="go"
              onSubmitEditing={submit}
            />
            <ErrorText>{error}</ErrorText>
            <Button title="Changer le mot de passe" loading={loading} onPress={submit} />
          </View>
        )}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = themedStyles(() => ({
  container: { padding: 24, gap: 24 },
  header: { alignItems: 'center', gap: 8, marginTop: 12 },
  iconWrap: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  title: { fontSize: 24, fontFamily: Fonts.headingBold, color: Colors.text, textAlign: 'center' },
  subtitle: { fontSize: 15, fontFamily: Fonts.regular, color: Colors.muted, textAlign: 'center', lineHeight: 21 },
}));
