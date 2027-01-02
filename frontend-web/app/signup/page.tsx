'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { authClient } from '@/lib/auth-client';
import { api } from '@/lib/api';
import { apiErrorMessage } from '@/lib/errors';
import { prepareAvatarImage } from '@/lib/media';
import { AuthLayout, AuthInput, AuthButton, AuthError } from '@/components/auth/AuthLayout';
import { PasswordRules } from '@/components/auth/PasswordRules';
import { emailProblem, nameProblem, nicknameProblem, passwordProblem } from '@/lib/credential-rules';

// Format Tailwind attendu par <Avatar /> (bg-gradient-to-br ${color})
// Chaque couleur va d'une teinte à une nuance plus foncée de la même teinte,
// assez sombre pour que l'initiale blanche reste lisible.
const AVATAR_COLORS = [
  'from-[#9D5A14] to-[#7A4410]',
  'from-[#AB4F31] to-[#843E26]',
  'from-[#8A6A3B] to-[#6B512C]',
  'from-[#0B7A55] to-[#085E42]',
  'from-[#2060EB] to-[#1148BF]',
  'from-[#5B5550] to-[#3F3A36]',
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
  // Champs déjà quittés une fois : on n'affiche pas d'erreur pendant la première saisie
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const touch = (field: string) => setTouched((t) => ({ ...t, [field]: true }));

  // Ce qui ne va pas dans chaque champ, en phrase complète
  const problems = {
    firstName: nameProblem(firstName, 'prénom'),
    lastName: nameProblem(lastName, 'nom'),
    nickname: (() => { const p = nicknameProblem(nickname); return p ? `${p}.` : null; })(),
    email: emailProblem(email),
    password: passwordProblem(password),
  };
  // Refus du serveur rattaché au champ concerné (pseudo déjà pris, domaine sans e-mail…),
  // effacé dès qu'on modifie ce champ
  const [serverErrors, setServerErrors] = useState<Partial<Record<keyof typeof problems, string>>>({});
  const edit = (field: keyof typeof problems, set: (v: string) => void) => (v: string) => {
    set(v);
    if (serverErrors[field]) setServerErrors((e) => ({ ...e, [field]: undefined }));
  };
  const shown = (field: keyof typeof problems) =>
    (touched[field] ? problems[field] ?? '' : '') || serverErrors[field] || '';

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
      // Mêmes règles que le serveur, vérifiées avant l'envoi. Chaque champ
      // fautif affiche sous lui ce qui ne va pas, et le premier reçoit le focus.
      setTouched({ firstName: true, lastName: true, nickname: true, email: true, password: true });
      const firstBad = (Object.keys(problems) as (keyof typeof problems)[]).find((k) => problems[k]);
      if (firstBad) {
        document.getElementById(`signup-${firstBad}`)?.focus();
        setLoading(false);
        return;
      }
      const { data, error: authError } = await authClient.signUp.email({
        email, password, name: nickname, firstName, lastName, nickname,
      } as Parameters<typeof authClient.signUp.email>[0]); // champs additionnels déclarés côté serveur
      if (authError) {
        const msg = authError.message || '';
        const field: keyof typeof problems | null = /pseudo/i.test(msg) ? 'nickname'
          : authError.code === 'USER_ALREADY_EXISTS' || authError.code === 'USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL' ? 'email'
          : /e-?mail|domaine|adresse/i.test(msg) ? 'email'
          : /mot de passe/i.test(msg) ? 'password'
          : null;
        if (field) {
          const text = field === 'email' && authError.code?.startsWith('USER_ALREADY_EXISTS')
            ? 'Un compte existe déjà avec cette adresse. Connecte-toi, ou utilise une autre adresse.'
            : msg;
          setServerErrors({ [field]: text });
          document.getElementById(`signup-${field}`)?.focus();
          setLoading(false);
          return;
        }
        setError(authError.message || 'Le compte n’a pas pu être créé. Vérifie ta connexion à Internet, puis réessaie.');
        setLoading(false);
        return;
      }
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
      <AuthLayout tagline={['Toutes vos conversations,', 'une seule application.']}>
        <h1 className="text-3xl font-semibold tracking-tight text-[#2B2A27] mb-3">Vérifie ta boîte mail</h1>
        <p className="text-sm text-[#6B655C]">
          Ton compte est créé. Clique sur le lien envoyé à <strong>{email}</strong> pour confirmer ton adresse,
          puis tu pourras te connecter et ajouter ta photo de profil.
        </p>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout tagline={['Toutes vos conversations,', 'une seule application.']}>
      <div className="mb-6">
        <h1 className="text-3xl lg:text-4xl font-semibold tracking-tight text-[#2B2A27] mb-1">Créer un compte</h1>
        <p className="text-sm text-[#6B655C]">Rejoins Saturn et commence à discuter</p>
      </div>

      <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-3.5">
        {/* Sélecteur d'avatar */}
        <div className="flex items-center gap-4 p-3 rounded-2xl bg-[#F5F4EE] border border-[rgba(60,52,40,0.10)]">
          <div className="relative flex-shrink-0">
            <button
              type="button" onClick={() => fileRef.current?.click()} aria-label="Choisir une photo de profil"
              className={`w-14 h-14 rounded-2xl overflow-hidden flex items-center justify-center text-xl font-black text-white ${image ? '' : `bg-gradient-to-br ${color}`}`}
            >
              {image ? <img src={image} alt="avatar" className="w-full h-full object-cover" /> : <span className="select-none">{initial}</span>}
            </button>
            <button
              type="button" onClick={() => fileRef.current?.click()}
              className="absolute -bottom-1.5 -right-1.5 w-6 h-6 rounded-full flex items-center justify-center shadow-md bg-gradient-to-br from-[#9D5A14] to-[#7A4410]"
              title="Ajouter une photo" aria-label="Ajouter une photo"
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
              <button type="button" onClick={() => fileRef.current?.click()} className="font-semibold text-[#9D5A14] hover:text-[#7A4410] transition-colors">
                {image ? 'Changer' : 'Ajouter'}
              </button>
              {image ? (
                <><span className="text-[#716B62]" aria-hidden="true">·</span>
                <button type="button" onClick={removePhoto} className="font-medium text-[#6B655C] hover:text-[#B3261E] transition-colors">Supprimer</button></>
              ) : (
                <><span className="text-[#716B62]" aria-hidden="true">·</span>
                <button type="button" onClick={() => setShowColors((v) => !v)} className="font-medium text-[#6B655C] hover:text-[#9D5A14] transition-colors">Couleur</button></>
              )}
            </div>
            {preparing && <p className="text-xs text-[#6B655C] mt-1.5">Préparation de la photo…</p>}
            {photoError && <p role="alert" className="text-xs text-[#B3261E] mt-1.5">{photoError}</p>}
            {showColors && !image && (
              <div className="flex gap-1.5 mt-2">
                {AVATAR_COLORS.map((c) => (
                  <button
                    key={c} type="button" onClick={() => setColor(c)}
                    aria-label={`Couleur ${AVATAR_COLORS.indexOf(c) + 1}`} aria-pressed={color === c}
                    className={`w-6 h-6 rounded-lg bg-gradient-to-br ${c} ring-2 transition ${color === c ? 'ring-[#9D5A14]' : 'ring-transparent'}`}
                  />
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 min-[400px]:grid-cols-2 gap-3">
          <AuthInput id="signup-firstName" label="Prénom" value={firstName} onChange={edit('firstName', setFirstName)} onBlur={() => firstName && touch('firstName')}
            placeholder="Jean" autoComplete="given-name" error={shown('firstName')} />
          <AuthInput id="signup-lastName" label="Nom" value={lastName} onChange={edit('lastName', setLastName)} onBlur={() => lastName && touch('lastName')}
            placeholder="Dupont" autoComplete="family-name" error={shown('lastName')} />
        </div>
        <AuthInput
          id="signup-nickname" label="Pseudo" value={nickname} onChange={edit('nickname', setNickname)} onBlur={() => nickname && touch('nickname')}
          placeholder="jean_dupont" autoComplete="username" error={shown('nickname')}
          hint="Unique, il sert aussi à te connecter. Sans espace."
        />
        <AuthInput id="signup-email" label="E-mail" type="email" inputMode="email" value={email} onChange={edit('email', setEmail)} onBlur={() => email && touch('email')}
          placeholder="jean@exemple.com" autoComplete="email" error={shown('email')} />
        <div className="flex flex-col gap-2">
          <AuthInput id="signup-password" label="Mot de passe" type="password" value={password} onChange={edit('password', setPassword)} onBlur={() => password && touch('password')}
            placeholder="10 caractères minimum" autoComplete="new-password" error={shown('password')} />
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
        <a href="/login" className="font-semibold text-[#9D5A14] hover:text-[#7A4410] transition-colors">Se connecter</a>
      </p>
    </AuthLayout>
  );
}
