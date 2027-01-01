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
  if (value.length < 3 || value.length > 30) return 'Entre 3 et 30 caractères';
  if (!/^[\p{L}\p{N}_.-]+$/u.test(value)) return 'Lettres, chiffres, « _ », « . » et « - » seulement (pas d’espace)';
  return null;
}
