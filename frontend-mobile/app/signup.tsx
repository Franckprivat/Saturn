import { useRef, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View, type TextInputInstance } from 'react-native';
import { router } from 'expo-router';
import { Image } from 'expo-image';
import { Icon } from '@/components/ui/icon';
import { useCirclePhotoPicker, type CroppedPhoto } from '@/components/profile/circle-crop';
import { Colors, Fonts, themedStyles } from '@/constants/theme';
import { Button, EmptyState, ErrorText, TextField } from '@/components/ui';
import { PasswordRules } from '@/components/profile/password-rules';
import { api, uploadFile } from '@/lib/api';
import { emailProblem, nameProblem, nicknameProblem, passwordProblem } from '@/lib/credential-rules';
import { authClient } from '@/lib/auth-client';
import type { Profile } from '@/lib/types';
import { useSessionStore } from '@/store/session';

/**
 * Envoie la photo choisie à l'inscription, une fois la session ouverte
 * (l'upload l'exige). L'écran d'inscription a déjà laissé place à l'app à ce
 * moment-là : en cas d'échec, une alerte prévient au lieu de perdre la photo en silence.
 */
async function uploadSignupPhoto(photo: CroppedPhoto) {
  try {
    const uploaded = await uploadFile(photo);
    const updated = await api<Profile>('/users/me', { method: 'PATCH', body: { image: uploaded.url } });
    const { profile, setProfile } = useSessionStore.getState();
    setProfile({ ...(profile ?? {}), ...updated } as Profile);
  } catch (e) {
    Alert.alert(
      'Photo de profil non ajoutée',
      `${(e as Error).message}\nTon compte est bien créé : tu peux ajouter ta photo depuis l'onglet Profil.`,
    );
  }
}

export default function SignupScreen() {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [nickname, setNickname] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [checkEmail, setCheckEmail] = useState(false);
  const [photo, setPhoto] = useState<CroppedPhoto | null>(null);
  const photoPicker = useCirclePhotoPicker();
  // Erreurs affichées sous chaque champ : après un premier envoi, ou quand on quitte un champ rempli
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const touch = (f: string) => setTouched((t) => ({ ...t, [f]: true }));
  // Refus du serveur rattaché à un champ (pseudo déjà pris…), effacé quand on modifie ce champ
  const [serverErrors, setServerErrors] = useState<Record<string, string | undefined>>({});
  const firstNameRef = useRef<TextInputInstance>(null);
  const lastNameRef = useRef<TextInputInstance>(null);
  const nicknameRef = useRef<TextInputInstance>(null);
  const emailRef = useRef<TextInputInstance>(null);
  const passwordRef = useRef<TextInputInstance>(null);
  const confirmRef = useRef<TextInputInstance>(null);
  const focusField = (f: string) => {
    const map = { firstName: firstNameRef, lastName: lastNameRef, nickname: nicknameRef, email: emailRef, password: passwordRef, confirm: confirmRef };
    map[f as keyof typeof map]?.current?.focus();
  };
  const problems = {
    firstName: nameProblem(firstName, 'prénom'),
    lastName: nameProblem(lastName, 'nom'),
    nickname: (() => { const p = nicknameProblem(nickname); return p ? `${p}.` : null; })(),
    email: emailProblem(email),
    password: passwordProblem(password),
    confirm: !confirm ? 'Retape ton mot de passe pour le confirmer.'
      : confirm !== password ? 'Les deux mots de passe sont différents : vérifie les majuscules et les symboles.' : null,
  };
  type Field = keyof typeof problems;
  const shown = (f: Field) => (touched[f] ? problems[f] ?? undefined : undefined) || serverErrors[f];
  const edit = (f: Field, set: (v: string) => void) => (v: string) => {
    set(v);
    if (serverErrors[f]) setServerErrors((e) => ({ ...e, [f]: undefined }));
  };

  // Même choix que l'onglet Profil : recadrage dans un cercle, JPEG compressé
  const pickPhoto = async () => {
    const picked = await photoPicker.pick();
    if (picked) setPhoto(picked);
  };

  const submit = async () => {
    setError('');
    // Mêmes règles que le serveur, vérifiées avant l'envoi : chaque champ fautif
    // dit sous lui ce qui ne va pas, et le premier reçoit le curseur.
    setTouched({ firstName: true, lastName: true, nickname: true, email: true, password: true, confirm: true });
    const firstBad = (Object.keys(problems) as Field[]).find((f) => problems[f]);
    if (firstBad) {
      focusField(firstBad);
      return;
    }
    setLoading(true);
    try {
      const { data, error: authError } = await authClient.signUp.email({
        email: email.trim(),
        password,
        name: nickname.trim(),
        nickname: nickname.trim(),
        firstName: firstName.trim(),
        lastName: lastName.trim(),
      });
      if (authError) {
        const msg = authError.message || '';
        const field: Field | null = /pseudo/i.test(msg) ? 'nickname'
          : authError.code?.startsWith('USER_ALREADY_EXISTS') || /e-?mail|domaine|adresse/i.test(msg) ? 'email'
          : /mot de passe/i.test(msg) ? 'password'
          : null;
        if (field) {
          setServerErrors({
            [field]: authError.code?.startsWith('USER_ALREADY_EXISTS')
              ? 'Un compte existe déjà avec cette adresse. Connecte-toi, ou utilise une autre adresse.'
              : msg,
          });
          focusField(field);
          return;
        }
        setError(msg || 'Le compte n’a pas pu être créé. Vérifie ta connexion à Internet, puis réessaie.');
        return;
      }
      // Vérification d'e-mail activée côté serveur : pas de session tout de suite
      if (!data?.token) {
        setCheckEmail(true);
        return;
      }
      if (photo) void uploadSignupPhoto(photo);
    } catch {
      setError('Impossible de joindre Saturn. Vérifie ta connexion à Internet, puis réessaie.');
    } finally {
      setLoading(false);
    }
  };

  if (checkEmail) {
    return (
      <EmptyState
        icon="mail-unread-outline"
        title="Vérifie ta boîte mail"
        text={`Un lien de confirmation a été envoyé à ${email.trim()}. Clique dessus puis reviens te connecter.${photo ? ' Tu pourras ensuite ajouter ta photo depuis l\'onglet Profil.' : ''}`}
        action={<Button title="Retour à la connexion" onPress={() => router.back()} style={{ marginTop: 12 }} />}
      />
    );
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
        <View style={styles.header}>
          <Icon name="person-round-add-outline" size={48} color={Colors.primaryText} strokeWidth={1.6} />
          <Text style={styles.title}>Rejoins Saturn</Text>
          <Text style={styles.subtitle}>Discute avec tes amis et tes communautés.</Text>
        </View>
        <View style={styles.photoRow}>
          <Pressable onPress={pickPhoto} accessibilityLabel="Choisir une photo de profil" style={styles.photo}>
            {photo ? (
              <Image source={{ uri: photo.uri }} style={styles.photoImage} contentFit="cover" />
            ) : (
              <Text style={styles.photoInitial}>{(nickname.trim().charAt(0) || '?').toUpperCase()}</Text>
            )}
            <View style={styles.photoBadge}>
              <Icon name="camera" size={13} color="#fff" />
            </View>
          </Pressable>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={styles.photoLabel}>Photo de profil (facultatif)</Text>
            <View style={{ flexDirection: 'row', gap: 14 }}>
              <Pressable onPress={pickPhoto} hitSlop={8}>
                <Text style={styles.photoAction}>{photo ? 'Changer' : 'Ajouter'}</Text>
              </Pressable>
              {photo && (
                <Pressable onPress={() => setPhoto(null)} hitSlop={8}>
                  <Text style={[styles.photoAction, { color: Colors.muted }]}>Supprimer</Text>
                </Pressable>
              )}
            </View>
          </View>
        </View>
        <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start' }}>
          <View style={{ flex: 1 }}>
            <TextField ref={firstNameRef} label="Prénom" value={firstName} onChangeText={edit('firstName', setFirstName)} onBlur={() => firstName && touch('firstName')}
              error={shown('firstName')} placeholder="Jean" autoComplete="given-name" maxLength={50} />
          </View>
          <View style={{ flex: 1 }}>
            <TextField ref={lastNameRef} label="Nom" value={lastName} onChangeText={edit('lastName', setLastName)} onBlur={() => lastName && touch('lastName')}
              error={shown('lastName')} placeholder="Dupont" autoComplete="family-name" maxLength={50} />
          </View>
        </View>
        <TextField
          ref={nicknameRef}
          label="Pseudo"
          value={nickname}
          onChangeText={edit('nickname', setNickname)}
          onBlur={() => nickname && touch('nickname')}
          placeholder="jean_dupont"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="username"
          maxLength={30}
          error={shown('nickname')}
        />
        {!shown('nickname') && <Text style={styles.hint}>Unique, il sert aussi à te connecter. Sans espace.</Text>}
        <TextField
          ref={emailRef}
          label="E-mail"
          value={email}
          onChangeText={edit('email', setEmail)}
          onBlur={() => email && touch('email')}
          error={shown('email')}
          placeholder="toi@exemple.com"
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
        />
        <TextField
          ref={passwordRef}
          label="Mot de passe"
          value={password}
          onChangeText={edit('password', setPassword)}
          onBlur={() => password && touch('password')}
          error={shown('password')}
          placeholder="10 caractères minimum"
          secureTextEntry
          autoComplete="new-password"
          textContentType="newPassword"
        />
        <PasswordRules password={password} />
        <TextField
          ref={confirmRef}
          label="Confirmer le mot de passe"
          value={confirm}
          onChangeText={setConfirm}
          onBlur={() => confirm && touch('confirm')}
          error={shown('confirm')}
          placeholder="Retape le mot de passe"
          secureTextEntry
          onSubmitEditing={submit}
        />
        <ErrorText>{error}</ErrorText>
        <Button title="Créer mon compte" loading={loading} onPress={submit} />
        <Text style={styles.terms}>
          En créant un compte, tu acceptes les{' '}
          <Text style={styles.termsLink} onPress={() => router.push('/legal/conditions')}>
            conditions d’utilisation
          </Text>{' '}
          et la{' '}
          <Text style={styles.termsLink} onPress={() => router.push('/legal/confidentialite')}>
            politique de confidentialité
          </Text>
          .
        </Text>
      </ScrollView>
      {photoPicker.element}
    </KeyboardAvoidingView>
  );
}

const styles = themedStyles(() => ({
  container: { padding: 24, gap: 14 },
  header: { alignItems: 'center', gap: 6, marginBottom: 10 },
  title: { fontSize: 24, fontFamily: Fonts.headingBold, color: Colors.text },
  subtitle: { fontSize: 15, fontFamily: Fonts.regular, color: Colors.muted, textAlign: 'center' },
  photoRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  photo: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoImage: { width: 64, height: 64, borderRadius: 32 },
  photoInitial: { color: '#fff', fontSize: 26, fontFamily: Fonts.headingBold },
  photoBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: Colors.secondary,
    borderWidth: 2,
    borderColor: Colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoLabel: { fontSize: 13, fontFamily: Fonts.semibold, color: Colors.muted },
  terms: { textAlign: 'center', fontSize: 13, lineHeight: 19, fontFamily: Fonts.regular, color: Colors.muted },
  termsLink: { color: Colors.primaryText, fontFamily: Fonts.semibold },
  hint: { fontSize: 13, fontFamily: Fonts.regular, color: Colors.muted, marginTop: -8 },
  photoAction: { fontSize: 15, fontFamily: Fonts.bold, color: Colors.primaryText },
}));
