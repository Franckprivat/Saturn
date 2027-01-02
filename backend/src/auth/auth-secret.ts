/**
 * Le secret better-auth signe les cookies de session. Absent, better-auth
 * retombe sur une valeur par défaut connue de tous : n'importe qui pourrait
 * fabriquer une session valide. En production, le serveur refuse de démarrer.
 */
export const MIN_SECRET_LENGTH = 32;

export function authSecretProblem(
  secret: string | undefined = process.env.BETTER_AUTH_SECRET,
): string | null {
  if (!secret) return 'BETTER_AUTH_SECRET manquant';
  if (secret.length < MIN_SECRET_LENGTH)
    return `BETTER_AUTH_SECRET trop court (${MIN_SECRET_LENGTH} caractères minimum)`;
  if (/^(REMPLACE|CHANGE|secret|changeme)/i.test(secret))
    return "BETTER_AUTH_SECRET vaut encore la valeur d'exemple";
  return null;
}

export function assertAuthSecret() {
  const problem = authSecretProblem();
  if (!problem) return;
  const hint =
    "génère-le avec : node -e \"console.log(require('crypto').randomBytes(64).toString('hex'))\"";
  if (process.env.NODE_ENV === 'production')
    throw new Error(`${problem} : ${hint}`);
  console.warn(`[auth] ${problem} (toléré hors production) : ${hint}`);
}
