/**
 * Limite d'évènements par connexion Socket.IO (seau à jetons). Le temps réel
 * échappe au rate limit HTTP : sans ce garde-fou, un script pouvait envoyer des
 * milliers de messages ou de signaux d'appel par seconde.
 */
export interface BucketRule {
  /** Évènements possibles d'affilée */
  capacity: number;
  /** Jetons rendus par seconde */
  refillPerSec: number;
}

/** Évènements qui créent du contenu visible par d'autres : limite plus stricte. */
export const HEAVY_SOCKET_EVENTS = new Set([
  'send_message',
  'send_poll',
  'forward_message',
  'edit_message',
  'delete_message',
  'add_reaction',
  'vote_poll',
  'call_offer',
  'group_call_start',
]);

export const SOCKET_LIMITS: { all: BucketRule; heavy: BucketRule } = {
  // Frappe, accusés de lecture, signaux ICE d'un appel de groupe : rafales courtes
  all: { capacity: 300, refillPerSec: 50 },
  // ~1 message par seconde en continu, 20 d'affilée
  heavy: { capacity: 20, refillPerSec: 1 },
};

class Bucket {
  private tokens: number;
  private last: number;
  constructor(
    private readonly rule: BucketRule,
    private readonly now: () => number,
  ) {
    this.tokens = rule.capacity;
    this.last = now();
  }
  take(): boolean {
    const t = this.now();
    this.tokens = Math.min(
      this.rule.capacity,
      this.tokens + ((t - this.last) / 1000) * this.rule.refillPerSec,
    );
    this.last = t;
    if (this.tokens < 1) return false;
    this.tokens -= 1;
    return true;
  }
}

export class SocketRateLimiter {
  private readonly all: Bucket;
  private readonly heavy: Bucket;
  constructor(limits = SOCKET_LIMITS, now: () => number = Date.now) {
    this.all = new Bucket(limits.all, now);
    this.heavy = new Bucket(limits.heavy, now);
  }
  /** True si l'évènement peut passer. */
  allow(event: string): boolean {
    if (!this.all.take()) return false;
    if (HEAVY_SOCKET_EVENTS.has(event) && !this.heavy.take()) return false;
    return true;
  }
}
