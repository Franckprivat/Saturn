import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Image } from 'expo-image';
import * as ImagePicker from 'expo-image-picker';
import { Icon } from '@/components/icon';
import { Colors, Fonts, themedStyles } from '@/constants/theme';
import { Button, EmptyState, ErrorText, TextField } from '@/components/ui';
import { PasswordRules } from '@/components/password-rules';
import { api, uploadFile } from '@/lib/api';
import { isStrongPassword, isValidEmailFormat, nicknameProblem } from '@/lib/credential-rules';
import { authClient } from '@/lib/auth-client';
import type { Profile } from '@/lib/types';
import { useSessionStore } from '@/store/session';

/**
 * Envoie la photo choisie à l'inscription, une fois la session ouverte
 * (l'upload l'exige). L'écran d'inscription a déjà laissé place à l'app à ce
 * moment-là : en cas d'échec, une alerte prévient au lieu de perdre la photo en silence.
 */
async function uploadSignupPhoto(asset: ImagePicker.ImagePickerAsset) {
  try {
    const uploaded = await uploadFile({
      uri: asset.uri,
      name: asset.fileName || 'avatar.jpg',
      type: asset.mimeType || 'image/jpeg',
    });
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
  const [photo, setPhoto] = useState<ImagePicker.ImagePickerAsset | null>(null);

  // Mêmes réglages que l'onglet Profil : recadrage carré, JPEG compressé
  const pickPhoto = async () => {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });
    if (!res.canceled && res.assets[0]) setPhoto(res.assets[0]);
  };

  const submit = async () => {
    setError('');
    if (!firstName.trim() || !lastName.trim() || !nickname.trim() || !email.trim() || !password) {
      setError('Tous les champs sont obligatoires.');
      return;
    }
    // Mêmes règles que le serveur, vérifiées avant l'envoi
    const pseudoError = nicknameProblem(nickname);
    if (pseudoError) {
      setError(`Pseudo : ${pseudoError.charAt(0).toLowerCase()}${pseudoError.slice(1)}.`);
      return;
    }
    if (!isValidEmailFormat(email)) {
      setError('Adresse e-mail invalide (exemple : jean@exemple.com).');
      return;
    }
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
      const { data, error: authError } = await authClient.signUp.email({
        email: email.trim(),
        password,
        name: nickname.trim(),
        nickname: nickname.trim(),
        firstName: firstName.trim(),
        lastName: lastName.trim(),
      });
      if (authError) {
        setError(authError.message || "Erreur lors de l'inscription.");
        return;
      }
      // Vérification d'e-mail activée côté serveur : pas de session tout de suite
      if (!data?.token) {
        setCheckEmail(true);
        return;
      }
      if (photo) void uploadSignupPhoto(photo);
    } catch {
      setError('Serveur injoignable. Vérifie ta connexion.');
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
          <Icon name="planet-outline" size={36} color={Colors.primary} />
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
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <TextField label="Prénom" value={firstName} onChangeText={setFirstName} placeholder="Jean" autoComplete="given-name" maxLength={50} />
          </View>
          <View style={{ flex: 1 }}>
            <TextField label="Nom" value={lastName} onChangeText={setLastName} placeholder="Dupont" autoComplete="family-name" maxLength={50} />
          </View>
        </View>
        <TextField
          label="Pseudo"
          value={nickname}
          onChangeText={setNickname}
          placeholder="jean_dupont"
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="username"
          maxLength={30}
          error={nickname && nicknameProblem(nickname) ? nicknameProblem(nickname)! : undefined}
        />
        <Text style={styles.hint}>Unique, il sert aussi à te connecter. Sans espace.</Text>
        <TextField
          label="E-mail"
          value={email}
          onChangeText={setEmail}
          placeholder="toi@exemple.com"
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
        />
        <TextField
          label="Mot de passe"
          value={password}
          onChangeText={setPassword}
          placeholder="10 caractères minimum"
          secureTextEntry
          autoComplete="new-password"
          textContentType="newPassword"
        />
        <PasswordRules password={password} />
        <TextField
          label="Confirmer le mot de passe"
          value={confirm}
          onChangeText={setConfirm}
          placeholder="••••••••"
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
  termsLink: { color: Colors.primary, fontFamily: Fonts.semibold },
  hint: { fontSize: 13, fontFamily: Fonts.regular, color: Colors.muted, marginTop: -8 },
  photoAction: { fontSize: 15, fontFamily: Fonts.bold, color: Colors.primary },
}));
