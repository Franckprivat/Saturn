'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { authClient } from '@/lib/auth-client';
import { api } from '@/lib/api';
import { apiErrorMessage } from '@/lib/errors';
import { prepareAvatarImage } from '@/lib/media';
import { AuthLayout, AuthInput, AuthButton, AuthError } from '@/components/AuthLayout';
import { PasswordRules } from '@/components/PasswordRules';
import { isStrongPassword, isValidEmailFormat, nicknameProblem } from '@/lib/credential-rules';

// Format Tailwind attendu par <Avatar /> (bg-gradient-to-br ${color})
const AVATAR_COLORS = [
  'from-[#C17629] to-[#D48E45]',
  'from-[#0EA5E9] to-[#38BDF8]',
  'from-[#10B981] to-[#34D399]',
  'from-[#F59E0B] to-[#FBBF24]',
  'from-[#EF4444] to-[#F97316]',
  'from-[#EC4899] to-[#F43F5E]',
];

export default function SignupPage() {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [nickname, setNickname] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Aperçu local : la photo n'est envoyée qu'après la création du compte
  // (l'upload exige une session).
  const [image, setImage] = useState<string | null>(null);
  const [photo, setPhoto] = useState<File | null>(null);
  const [checkEmail, setCheckEmail] = useState(false);
  const [color, setColor] = useState(AVATAR_COLORS[0]);
  const [showColors, setShowColors] = useState(false);
  // Erreur affichée sous la photo (et non en bas du formulaire, où on ne la voyait pas)
  const [photoError, setPhotoError] = useState('');
  const [preparing, setPreparing] = useState(false);
  // Compte déjà créé mais photo pas encore envoyée : le bouton ne fait plus que l'envoi
  const [accountCreated, setAccountCreated] = useState(false);

  const initial = (nickname || firstName || '?').charAt(0).toUpperCase();

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setPhotoError('');
    // Même limite que la page Profil : une photo de téléphone dépasse souvent 5 Mo
    if (file.size > 15 * 1024 * 1024) { setPhotoError('Image trop lourde (max 15 Mo).'); return; }
    setPreparing(true);
    try {
      // Compressée et convertie (HEIC…) dès maintenant : l'aperçu montre
      // exactement ce qui sera envoyé, et un format illisible est signalé ici.
      const prepared = await prepareAvatarImage(file);
      if (image) URL.revokeObjectURL(image);
      setPhoto(prepared);
      setImage(URL.createObjectURL(prepared));
      setShowColors(false);
    } catch (err) {
      setPhotoError(err instanceof Error ? err.message : 'Image illisible.');
    } finally {
      setPreparing(false);
    }
  };

  const removePhoto = () => {
    if (image) URL.revokeObjectURL(image);
    setImage(null);
    setPhoto(null);
    setPhotoError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (preparing) return;
    setError('');
    setPhotoError('');
    setLoading(true);
    if (!accountCreated) {
      // Mêmes règles que le serveur, vérifiées avant l'envoi
      const pseudoError = nicknameProblem(nickname);
      const localError = pseudoError ? `Pseudo : ${pseudoError.charAt(0).toLowerCase()}${pseudoError.slice(1)}.`
        : !isValidEmailFormat(email) ? 'Adresse e-mail invalide (exemple : jean@exemple.com).'
        : !isStrongPassword(password) ? 'Le mot de passe ne respecte pas toutes les règles ci-dessus.'
        : '';
      if (localError) { setError(localError); setLoading(false); return; }
      const { data, error: authError } = await authClient.signUp.email({
        email, password, name: nickname, firstName, lastName, nickname,
      } as Parameters<typeof authClient.signUp.email>[0]); // champs additionnels déclarés côté serveur
      if (authError) { setError(authError.message || "Erreur lors de l'inscription"); setLoading(false); return; }
      // Vérification d'e-mail activée : pas de session tant que l'adresse n'est pas confirmée
      if (!data?.token) { setCheckEmail(true); setLoading(false); return; }
      setAccountCreated(true);
    }
    let uploaded: string | null = null;
    if (photo) {
      try {
        const fd = new FormData();
        fd.append('file', photo);
        uploaded = (await api.post('/upload', fd)).data.url;
      } catch (err) {
        // Avant, l'échec était ignoré et la photo disparaissait sans un mot
        const reason = apiErrorMessage(err, "La photo n'a pas pu être envoyée").replace(/[.!]?$/, '.');
        setPhotoError(`${reason} Réessaie, change de photo ou supprime-la pour continuer.`);
        setLoading(false);
        return;
      }
    }
    try {
      await api.patch('/users/me', { image: uploaded, avatarColor: uploaded ? null : color });
    } catch { /* non bloquant */ }
    router.push('/chat');
  };

  if (checkEmail) {
    return (
      <AuthLayout tagline={['Rejoins la communauté,', "c'est gratuit."]}>
        <h1 className="text-3xl font-semibold tracking-tight text-[#2B2A27] mb-3">Vérifie ta boîte mail</h1>
        <p className="text-sm text-[#6B655C]">
          Ton compte est créé. Clique sur le lien envoyé à <strong>{email}</strong> pour confirmer ton adresse,
          puis tu pourras te connecter et ajouter ta photo de profil.
        </p>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout tagline={['Rejoins la communauté,', "c'est gratuit."]}>
      <div className="mb-6">
        <h1 className="text-3xl lg:text-4xl font-semibold tracking-tight text-[#2B2A27] mb-1">Créer un compte</h1>
        <p className="text-sm text-[#6B655C]">Rejoins Saturn et commence à discuter</p>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
        {/* Sélecteur d'avatar */}
        <div className="flex items-center gap-4 p-3 rounded-2xl bg-[#F5F4EE] border border-[rgba(60,52,40,0.10)]">
          <div className="relative flex-shrink-0">
            <button
              type="button" onClick={() => fileRef.current?.click()}
              className={`w-14 h-14 rounded-2xl overflow-hidden flex items-center justify-center text-xl font-black text-white ${image ? '' : `bg-gradient-to-br ${color}`}`}
            >
              {image ? <img src={image} alt="avatar" className="w-full h-full object-cover" /> : <span className="select-none">{initial}</span>}
            </button>
            <button
              type="button" onClick={() => fileRef.current?.click()}
              className="absolute -bottom-1.5 -right-1.5 w-6 h-6 rounded-full flex items-center justify-center shadow-md bg-gradient-to-br from-[#C17629] to-[#D48E45]"
              title="Ajouter une photo"
            >
              <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" /><circle cx="12" cy="13" r="4" />
              </svg>
            </button>
            <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleFileChange} />
          </div>

          <div className="flex-1 min-w-0">
            <p className="text-xs font-medium text-[#6B655C] mb-1.5">Photo de profil</p>
            <div className="flex items-center gap-2 text-xs flex-wrap">
              <button type="button" onClick={() => fileRef.current?.click()} className="font-semibold text-[#C17629] hover:text-[#D48E45] transition-colors">
                {image ? 'Changer' : 'Ajouter'}
              </button>
              {image ? (
                <><span className="text-[#CBD5E1]">·</span>
                <button type="button" onClick={removePhoto} className="font-medium text-[#6B655C] hover:text-[#EF4444] transition-colors">Supprimer</button></>
              ) : (
                <><span className="text-[#CBD5E1]">·</span>
                <button type="button" onClick={() => setShowColors((v) => !v)} className="font-medium text-[#6B655C] hover:text-[#C17629] transition-colors">Couleur</button></>
              )}
            </div>
            {preparing && <p className="text-xs text-[#6B655C] mt-1.5">Préparation de la photo…</p>}
            {photoError && <p role="alert" className="text-xs text-[#EF4444] mt-1.5">{photoError}</p>}
            {showColors && !image && (
              <div className="flex gap-1.5 mt-2">
                {AVATAR_COLORS.map((c) => (
                  <button
                    key={c} type="button" onClick={() => setColor(c)}
                    className={`w-5 h-5 rounded-lg bg-gradient-to-br ${c} ring-2 transition-all ${color === c ? 'ring-[#C17629]' : 'ring-transparent'}`}
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <AuthInput label="Prénom" value={firstName} onChange={setFirstName} placeholder="Jean" minLength={2} autoComplete="given-name" />
          <AuthInput label="Nom" value={lastName} onChange={setLastName} placeholder="Dupont" minLength={2} autoComplete="family-name" />
        </div>
        <AuthInput
          label="Pseudo" value={nickname} onChange={setNickname} placeholder="jean_dupont" minLength={3} autoComplete="username"
          hint={nickname && nicknameProblem(nickname) ? nicknameProblem(nickname)! : 'Unique, il sert aussi à te connecter. Sans espace.'}
        />
        <AuthInput label="Email" type="email" value={email} onChange={setEmail} placeholder="jean@exemple.com" autoComplete="email" />
        <div className="flex flex-col gap-2">
          <AuthInput label="Mot de passe" type="password" value={password} onChange={setPassword} placeholder="••••••••••" minLength={10} autoComplete="new-password" />
          <PasswordRules password={password} />
        </div>

        <AuthError message={error} />
        {accountCreated && (
          <p className="text-xs text-[#6B655C]">Ton compte est créé. Il ne reste plus qu&apos;à envoyer ta photo.</p>
        )}
        <AuthButton loading={loading || preparing}>{accountCreated ? 'Continuer' : 'Créer mon compte'}</AuthButton>
      </form>

      <p className="text-center text-sm mt-6 text-[#6B655C]">
        Déjà un compte ?{' '}
        <a href="/login" className="font-semibold text-[#C17629] hover:text-[#D48E45] transition-colors">Se connecter</a>
      </p>
    </AuthLayout>
  );
}
