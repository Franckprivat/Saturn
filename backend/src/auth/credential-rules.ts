import { promises as dns } from 'dns';

/*
 * Règles des identifiants (mot de passe, e-mail, pseudo), appliquées par
 * better-auth (better-auth.instance.ts) et par la modification du profil.
 * Les applications web et mobile affichent les mêmes règles
 * (frontend-web/lib/credential-rules.ts, frontend-mobile/lib/credential-rules.ts) :
 * les garder synchronisées.
 */

export const PASSWORD_MIN_LENGTH = 10;
export const PASSWORD_MAX_LENGTH = 128;

/** Règles que le mot de passe ne respecte pas (liste vide = valide). */
export function passwordProblems(password: unknown): string[] {
  if (typeof password !== 'string') return ['Mot de passe manquant'];
  const problems: string[] = [];
  if (password.length < PASSWORD_MIN_LENGTH)
    problems.push(`au moins ${PASSWORD_MIN_LENGTH} caractères`);
  if (password.length > PASSWORD_MAX_LENGTH)
    problems.push(`au plus ${PASSWORD_MAX_LENGTH} caractères`);
  if (!/\p{Ll}/u.test(password)) problems.push('une minuscule');
  if (!/\p{Lu}/u.test(password)) problems.push('une majuscule');
  if (!/\p{N}/u.test(password)) problems.push('un chiffre');
  // Symbole : tout ce qui n'est ni lettre, ni chiffre, ni espace
  if (!/[^\p{L}\p{N}\s]/u.test(password))
    problems.push('un symbole (!, ?, #, @…)');
  return problems;
}

export function passwordErrorMessage(problems: string[]): string {
  return `Le mot de passe doit contenir ${problems.join(', ')}.`;
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * Format d'adresse strict : partie locale sans point au début, à la fin ni
 * doublé, domaine avec une extension d'au moins deux lettres (« a@b » et
 * « jean@gmail » sont refusés).
 */
const EMAIL_RE =
  /^(?!\.)(?!.*\.\.)[a-z0-9._%+-]{1,64}(?<!\.)@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/;

export function isValidEmailFormat(email: unknown): email is string {
  return (
    typeof email === 'string' &&
    email.length <= 254 &&
    EMAIL_RE.test(normalizeEmail(email))
  );
}

const DNS_TIMEOUT_MS = 3000;

/**
 * Le domaine peut-il recevoir des e-mails ? Cherche un enregistrement MX
 * (ou, à défaut, une adresse A/AAAA, comme le font les serveurs de mail).
 * Refuse seulement quand le DNS répond clairement « non » : une panne ou
 * une lenteur du DNS ne doit pas bloquer les inscriptions.
 */
export async function emailDomainAcceptsMail(email: string): Promise<boolean> {
  const domain = normalizeEmail(email).split('@')[1];
  if (!domain) return false;
  const check = async (): Promise<boolean> => {
    if ((await domainMailStatus(domain)) !== 'none') return true;
    // Un DNS qui répond « inconnu » à tout (réseau filtré, mauvaise config)
    // refuserait toutes les adresses : on vérifie d'abord qu'il connaît un
    // domaine de référence avant de croire sa réponse.
    return (await domainMailStatus(DNS_CONTROL_DOMAIN)) !== 'yes';
  };
  const timeout = new Promise<boolean>((resolve) =>
    setTimeout(() => resolve(true), DNS_TIMEOUT_MS).unref(),
  );
  return Promise.race([check(), timeout]);
}

/** Domaine qui reçoit forcément des e-mails, pour tester le DNS lui-même. */
const DNS_CONTROL_DOMAIN = 'gmail.com';

/**
 * 'yes' : MX (ou adresse A/AAAA) trouvé ; 'none' : le DNS répond qu'il n'y en
 * a pas (ou MX nul, RFC 7505) ; 'unknown' : erreur DNS, on ne conclut rien.
 */
async function domainMailStatus(
  domain: string,
): Promise<'yes' | 'none' | 'unknown'> {
  try {
    const mx = await dns.resolveMx(domain);
    if (mx.length > 0)
      return mx.some((r) => r.exchange && r.exchange !== '.') ? 'yes' : 'none';
  } catch (err) {
    if (!isNoRecord(err)) return 'unknown';
  }
  for (const resolve of [dns.resolve4, dns.resolve6]) {
    try {
      if ((await resolve(domain)).length > 0) return 'yes';
    } catch (err) {
      if (!isNoRecord(err)) return 'unknown';
    }
  }
  return 'none';
}

function isNoRecord(err: unknown): boolean {
  const code = (err as { code?: string } | null)?.code;
  return code === 'ENOTFOUND' || code === 'ENODATA';
}

/** Vérification DNS du domaine : désactivable (EMAIL_DOMAIN_CHECK=false) et coupée en test. */
export function emailDomainCheckEnabled(
  env: NodeJS.ProcessEnv = process.env,
): boolean {
  return env.EMAIL_DOMAIN_CHECK !== 'false' && env.NODE_ENV !== 'test';
}

export const NICKNAME_MIN_LENGTH = 3;
export const NICKNAME_MAX_LENGTH = 30;

/**
 * Pseudo : sert aussi d'identifiant de connexion. Lettres (accents compris),
 * chiffres, « _ », « . » et « - », sans espace ni « @ » (qui le confondrait
 * avec une adresse e-mail).
 */
const NICKNAME_RE = /^[\p{L}\p{N}_.-]+$/u;

/** Problème du pseudo, ou null s'il est valide. */
export function nicknameProblem(nickname: unknown): string | null {
  if (typeof nickname !== 'string' || !nickname.trim())
    return 'Choisis un pseudo';
  const value = nickname.trim();
  if (value.length < NICKNAME_MIN_LENGTH || value.length > NICKNAME_MAX_LENGTH)
    return `Le pseudo doit faire entre ${NICKNAME_MIN_LENGTH} et ${NICKNAME_MAX_LENGTH} caractères`;
  if (!NICKNAME_RE.test(value))
    return 'Le pseudo ne peut contenir que des lettres, des chiffres, « _ », « . » et « - » (pas d’espace)';
  return null;
}
