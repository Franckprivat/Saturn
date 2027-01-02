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

/**
 * Essais de code secret par compte : au bout de `max` erreurs, plus aucun essai
 * pendant `lockMs`, puis le délai double à chaque nouvelle série d'erreurs.
 * La limite par adresse IP ne suffit pas (un code à 4 chiffres se devine en
 * changeant d'adresse) : celle-ci suit le compte, d'où qu'il essaie.
 * En mémoire : avec plusieurs instances du backend, chacune compte de son côté.
 */
export class LockAttempts {
  private readonly state = new Map<
    string,
    { failures: number; lockedUntil: number; strikes: number }
  >();

  constructor(
    private readonly max = 5,
    private readonly lockMs = 15 * 60_000,
    private readonly now: () => number = Date.now,
  ) {}

  /** Millisecondes avant le prochain essai autorisé (0 = essai possible). */
  retryIn(userId: string): number {
    const s = this.state.get(userId);
    return s ? Math.max(0, s.lockedUntil - this.now()) : 0;
  }

  fail(userId: string) {
    const s = this.state.get(userId) ?? {
      failures: 0,
      lockedUntil: 0,
      strikes: 0,
    };
    s.failures += 1;
    if (s.failures >= this.max) {
      s.strikes += 1;
      s.failures = 0;
      s.lockedUntil =
        this.now() + this.lockMs * 2 ** Math.min(s.strikes - 1, 6);
    }
    this.state.set(userId, s);
  }

  succeed(userId: string) {
    this.state.delete(userId);
  }
}
