import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import * as Linking from 'expo-linking';
import { Icon } from '@/components/icon';
import { Button, ErrorText, TextField } from '@/components/ui';
import { Colors, Fonts, themedStyles } from '@/constants/theme';
import { authClient } from '@/lib/auth-client';

/**
 * « Mot de passe oublié », comme sur le site (frontend-web/app/forgot-password).
 * Le lien de l'e-mail rouvre l'appli sur l'écran « Nouveau mot de passe »
 * (saturn://reset-password, ou exp://…/--/reset-password dans Expo Go).
 */
export default function ForgotPasswordScreen() {
  const params = useLocalSearchParams<{ email?: string }>();
  const [email, setEmail] = useState(params.email ?? '');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const submit = async () => {
    setError('');
    if (!email.trim()) {
      setError('Renseigne ton adresse e-mail.');
      return;
    }
    setLoading(true);
    try {
      const { error: authError } = await authClient.requestPasswordReset({
        email: email.trim(),
        redirectTo: Linking.createURL('/reset-password'),
      });
      if (authError) {
        // Ex. compte démo (action refusée par le serveur) ou trop de demandes
        setError(
          authError.status === 403 || authError.status === 429
            ? authError.message || 'Action impossible pour ce compte.'
            : "Une erreur est survenue. Vérifie l'adresse e-mail.",
        );
        return;
      }
      setSent(true);
    } catch {
      setError('Serveur injoignable. Vérifie ta connexion.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
      <Stack.Screen options={{ title: 'Mot de passe oublié' }} />
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <View style={[styles.iconWrap, sent && { backgroundColor: 'rgba(16, 185, 129, 0.12)' }]}>
            <Icon name={sent ? 'mail-open-outline' : 'mail-unread-outline'} size={30} color={sent ? Colors.success : Colors.primary} />
          </View>
          <Text style={styles.title}>{sent ? 'E-mail envoyé' : 'Mot de passe oublié'}</Text>
          <Text style={styles.subtitle}>
            {sent
              ? `Si un compte existe pour ${email.trim()}, tu vas recevoir un lien. Ouvre-le depuis ce téléphone pour choisir un nouveau mot de passe. Pense à regarder dans tes spams : le lien expire dans 1 heure.`
              : "Entre ton adresse e-mail, on t'envoie un lien pour réinitialiser ton mot de passe."}
          </Text>
        </View>

        {sent ? (
          <View style={{ gap: 10 }}>
            <Button title="Retour à la connexion" onPress={() => router.back()} />
            <Button title="Renvoyer le lien" variant="ghost" loading={loading} onPress={submit} />
          </View>
        ) : (
          <View style={{ gap: 14 }}>
            <TextField
              label="Adresse e-mail"
              value={email}
              onChangeText={setEmail}
              placeholder="toi@exemple.com"
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              textContentType="emailAddress"
              returnKeyType="send"
              onSubmitEditing={submit}
              autoFocus
            />
            <ErrorText>{error}</ErrorText>
            <Button title="Envoyer le lien" loading={loading} disabled={!email.trim()} onPress={submit} />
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
