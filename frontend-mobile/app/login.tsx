import { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, View, type TextInputInstance } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Link } from 'expo-router';
import { Colors, Fonts, themedStyles } from '@/constants/theme';
import { Button, ErrorText, TextField } from '@/components/ui';
import { Icon } from '@/components/ui/icon';
import { authClient } from '@/lib/auth-client';
import { api } from '@/lib/api';
import { SERVER_URL } from '@/lib/config';

type DemoInfo = { enabled: boolean; email?: string; password?: string };

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState<'form' | 'demo' | null>(null);
  const [error, setError] = useState('');
  const [demo, setDemo] = useState<DemoInfo | null>(null);
  const passwordRef = useRef<TextInputInstance>(null);
  const emailRef = useRef<TextInputInstance>(null);
  // Champ vide au moment d'envoyer : le message s'affiche sous ce champ
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});

  useEffect(() => {
    api<DemoInfo>('/demo')
      .then(setDemo)
      .catch(() => {});
  }, []);

  const signIn = async (creds: { email: string; password: string }, kind: 'form' | 'demo') => {
    setError('');
    const missing = {
      email: creds.email.trim() ? undefined : 'Indique ton adresse e-mail ou ton pseudo.',
      password: creds.password ? undefined : 'Indique ton mot de passe.',
    };
    setFieldErrors(missing);
    if (missing.email) { emailRef.current?.focus(); return; }
    if (missing.password) { passwordRef.current?.focus(); return; }
    setLoading(kind);
    try {
      const { error: authError } = await authClient.signIn.email({
        email: creds.email.trim(),
        password: creds.password,
      });
      // Succès : la session change et la navigation bascule vers l'app
      if (authError)
        setError(
          authError.code === 'INVALID_EMAIL_OR_PASSWORD'
            ? 'Cet identifiant et ce mot de passe ne vont pas ensemble. Vérifie l’orthographe et les majuscules, ou touche « Mot de passe oublié ? ».'
            : authError.message || 'La connexion a échoué. Vérifie ta connexion à Internet, puis réessaie.',
        );
    } catch {
      setError('Impossible de joindre Saturn. Vérifie ta connexion à Internet, puis réessaie.');
    } finally {
      setLoading(null);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <View style={styles.brand}>
            {/* Icône posée sur le fond, sans tuile : lisible en clair comme en sombre */}
            <Icon name="chatbubbles-square-outline" size={56} color={Colors.primaryText} strokeWidth={1.6} style={styles.icon} />
            <Text style={styles.title}>Saturn</Text>
            <Text style={styles.subtitle}>Content de te revoir</Text>
          </View>

          <View style={styles.form}>
            <TextField
              ref={emailRef}
              label="E-mail ou pseudo"
              value={email}
              onChangeText={(v) => { setEmail(v); if (fieldErrors.email) setFieldErrors((e) => ({ ...e, email: undefined })); }}
              error={fieldErrors.email}
              placeholder="toi@exemple.com ou ton_pseudo"
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="username"
              keyboardType="email-address"
              textContentType="username"
              returnKeyType="next"
              onSubmitEditing={() => passwordRef.current?.focus()}
            />
            <TextField
              ref={passwordRef}
              label="Mot de passe"
              value={password}
              onChangeText={(v) => { setPassword(v); if (fieldErrors.password) setFieldErrors((e) => ({ ...e, password: undefined })); }}
              error={fieldErrors.password}
              placeholder="Ton mot de passe"
              secureTextEntry
              autoComplete="password"
              textContentType="password"
              returnKeyType="go"
              onSubmitEditing={() => signIn({ email, password }, 'form')}
            />
            <Link
              href={{ pathname: '/forgot-password', params: email.trim() ? { email: email.trim() } : {} }}
              style={styles.forgot}
            >
              Mot de passe oublié ?
            </Link>
            <ErrorText>{error}</ErrorText>
            <Button title="Se connecter" loading={loading === 'form'} onPress={() => signIn({ email, password }, 'form')} />

            {demo?.enabled && demo.email && demo.password && (
              <View style={{ gap: 6 }}>
                <Button
                  title="Essayer le compte démo"
                  variant="secondary"
                  loading={loading === 'demo'}
                  onPress={() => signIn({ email: demo.email!, password: demo.password! }, 'demo')}
                />
                <Text style={styles.hint}>Sans inscription · {demo.email}</Text>
              </View>
            )}
          </View>

          <Text style={styles.footer}>
            Pas encore de compte ?{' '}
            <Link href="/signup" style={styles.link}>
              Créer un compte
            </Link>
          </Text>
          <Text style={styles.legal}>
            <Link href="/legal/conditions" style={styles.legalLink}>
              Conditions
            </Link>
            {'  ·  '}
            <Link href="/legal/confidentialite" style={styles.legalLink}>
              Confidentialité
            </Link>
            {'  ·  '}
            <Link href="/legal/cookies" style={styles.legalLink}>
              Cookies
            </Link>
          </Text>
          <Text style={styles.server}>{SERVER_URL}</Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = themedStyles(() => ({
  safe: { flex: 1, backgroundColor: Colors.bg },
  container: { flexGrow: 1, justifyContent: 'center', padding: 24, gap: 28 },
  brand: { alignItems: 'center', gap: 8 },
  icon: { marginBottom: 8 },
  title: { fontSize: 32, fontFamily: Fonts.headingBold, color: Colors.text, letterSpacing: -0.5 },
  subtitle: { fontSize: 16, fontFamily: Fonts.regular, color: Colors.muted },
  form: { gap: 14 },
  hint: { textAlign: 'center', fontSize: 12, fontFamily: Fonts.regular, color: Colors.faint },
  footer: { textAlign: 'center', color: Colors.muted, fontSize: 15, fontFamily: Fonts.regular },
  link: { color: Colors.primaryText, fontFamily: Fonts.bold },
  forgot: { alignSelf: 'flex-end', marginTop: -6, color: Colors.primaryText, fontSize: 14, fontFamily: Fonts.semibold },
  legal: { textAlign: 'center', color: Colors.faint, fontSize: 13, fontFamily: Fonts.regular },
  legalLink: { color: Colors.muted, fontFamily: Fonts.medium },
  server: { textAlign: 'center', color: Colors.faint, fontSize: 11, fontFamily: Fonts.regular },
}));
