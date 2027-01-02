/*
 * Règles des identifiants, affichées pendant la saisie. Le serveur applique
 * les mêmes (backend/src/auth/credential-rules.ts) : les garder synchronisées.
 */

export const PASSWORD_MIN_LENGTH = 10;

export type PasswordRule = { label: string; ok: boolean };

/** État de chaque règle du mot de passe, dans l'ordre d'affichage. */
export function passwordRules(password: string): PasswordRule[] {
  return [
    { label: `${PASSWORD_MIN_LENGTH} caractères minimum`, ok: password.length >= PASSWORD_MIN_LENGTH },
    { label: 'Une minuscule', ok: /\p{Ll}/u.test(password) },
    { label: 'Une majuscule', ok: /\p{Lu}/u.test(password) },
    { label: 'Un chiffre', ok: /\p{N}/u.test(password) },
    { label: 'Un symbole (!, ?, #, @…)', ok: /[^\p{L}\p{N}\s]/u.test(password) },
  ];
}

export function isStrongPassword(password: string): boolean {
  return passwordRules(password).every((r) => r.ok);
}

const EMAIL_RE =
  /^(?!\.)(?!.*\.\.)[a-z0-9._%+-]{1,64}(?<!\.)@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/;

export function isValidEmailFormat(email: string): boolean {
  const value = email.trim().toLowerCase();
  return value.length <= 254 && EMAIL_RE.test(value);
}

/** Problème du pseudo (qui sert aussi à se connecter), ou null s'il est valide. */
export function nicknameProblem(nickname: string): string | null {
  const value = nickname.trim();
  if (!value) return 'Choisis un pseudo';
  if (value.length < 3) return `Trop court : 3 caractères minimum (tu en as ${value.length})`;
  if (value.length > 30) return `Trop long : 30 caractères maximum (tu en as ${value.length})`;
  if (/\s/.test(value)) return 'Pas d’espace : remplace-la par « _ », par exemple jean_dupont';
  const bad = [...new Set(value.replace(/[\p{L}\p{N}_.-]/gu, ''))];
  if (bad.length) return `Caractère${bad.length > 1 ? 's' : ''} non autorisé${bad.length > 1 ? 's' : ''} : ${bad.map((c) => `« ${c} »`).join(' ')}. Utilise des lettres, des chiffres, « _ », « . » ou « - »`;
  return null;
}

/*
 * Messages des formulaires : chacun dit ce qui ne va pas ET comment le
 * corriger, au lieu d'un simple « champ invalide ».
 */

/** Ce qui ne va pas dans l'adresse e-mail, ou null si elle est valide. */
export function emailProblem(email: string): string | null {
  const value = email.trim();
  if (!value) return 'Indique ton adresse e-mail, par exemple jean@exemple.com.';
  if (/\s/.test(value)) return 'Ton adresse contient une espace : retire-la.';
  const at = value.split('@').length - 1;
  if (at === 0) return 'Il manque le « @ » : une adresse ressemble à jean@exemple.com.';
  if (at > 1) return 'Ton adresse contient plusieurs « @ » : il n’en faut qu’un seul.';
  const [local, domain] = value.split('@');
  if (!local) return 'Il manque ton nom avant le « @ », par exemple jean@exemple.com.';
  if (!domain) return 'Il manque le domaine après le « @ », par exemple @gmail.com.';
  if (!domain.includes('.')) return `Il manque l’extension après « ${domain} », par exemple « ${domain}.com ».`;
  if (/\.\./.test(value)) return 'Ton adresse contient deux points à la suite (« .. ») : retires-en un.';
  if (local.startsWith('.') || local.endsWith('.')) return 'La partie avant le « @ » ne peut pas commencer ni finir par un point.';
  const ext = domain.split('.').pop() ?? '';
  if (ext.length < 2) return `L’extension « .${ext} » est trop courte : vérifie la fin de l’adresse (.com, .fr…).`;
  if (!isValidEmailFormat(value)) return 'Ton adresse contient un caractère non autorisé : utilise seulement des lettres sans accent, des chiffres, « . », « - », « _ » ou « + ».';
  return null;
}

/** Ce qui ne va pas dans un prénom ou un nom, ou null s'il est valide. */
export function nameProblem(value: string, field: 'prénom' | 'nom'): string | null {
  const v = value.trim();
  if (!v) return `Indique ton ${field}.`;
  if (v.length < 2) return `Ton ${field} doit faire au moins 2 lettres.`;
  return null;
}

/** Règles du mot de passe qui ne sont pas encore respectées, en une phrase. */
export function passwordProblem(password: string): string | null {
  if (!password) return 'Choisis un mot de passe.';
  if (password.length > 128) return `Ton mot de passe est trop long : 128 caractères maximum (tu en as ${password.length}).`;
  const missing = passwordRules(password).filter((r) => !r.ok).map((r) => r.label.charAt(0).toLowerCase() + r.label.slice(1));
  if (!missing.length) return null;
  if (password.length < PASSWORD_MIN_LENGTH) {
    const rest = missing.slice(1);
    return `Ton mot de passe fait ${password.length} caractère${password.length > 1 ? 's' : ''} : il en faut au moins ${PASSWORD_MIN_LENGTH}${rest.length ? `, et il manque ${rest.join(', ')}` : ''}.`;
  }
  return `Il manque ${missing.join(', ')}.`;
}
