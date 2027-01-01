import { randomBytes, scryptSync, timingSafeEqual } from 'crypto';

/** Code secret des discussions verrouillées : 4 à 8 chiffres. */
export const LOCK_CODE = /^\d{4,8}$/;

/** Empreinte « sel:empreinte » (scrypt) : le code n'est jamais stocké en clair. */
export function hashLockCode(code: string) {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(code, salt, 32).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyLockCode(
  code: string | undefined | null,
  stored: string | null | undefined,
) {
  if (!code || !stored || !LOCK_CODE.test(code)) return false;
  const [salt, hash] = stored.split(':');
  if (!salt || !hash) return false;
  const expected = Buffer.from(hash, 'hex');
  const actual = scryptSync(code, salt, expected.length);
  return timingSafeEqual(expected, actual);
}
