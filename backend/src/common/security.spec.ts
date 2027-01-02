import { isTrustedOrigin } from './request-origin';
import { SocketRateLimiter } from './socket-rate-limit';
import { LockAttempts } from '../conversations/chat-lock';
import { authSecretProblem } from '../auth/auth-secret';
import { storedFileName } from '../upload/storage';

describe('isTrustedOrigin', () => {
  const web = ['https://saturn.app'];
  it('accepte le site, l’appli mobile et les clients sans Origin', () => {
    expect(isTrustedOrigin(undefined, 'api', web)).toBe(true);
    expect(isTrustedOrigin('https://saturn.app', 'x', web)).toBe(true);
    expect(isTrustedOrigin('saturn://', 'x', web)).toBe(true);
  });
  it('accepte l’Origin égale à l’hôte appelé (WebSocket React Native)', () => {
    expect(isTrustedOrigin('http://10.0.0.2:3001', '10.0.0.2:3001', web)).toBe(
      true,
    );
  });
  it('refuse un autre site', () => {
    expect(isTrustedOrigin('https://evil.example', 'saturn.app', web)).toBe(
      false,
    );
    expect(
      isTrustedOrigin('https://saturn.app.evil.io', 'saturn.app', web),
    ).toBe(false);
    expect(isTrustedOrigin('null', 'saturn.app', web)).toBe(false);
  });
});

describe('SocketRateLimiter', () => {
  it('bloque une rafale de messages puis rend des jetons avec le temps', () => {
    let t = 0;
    const limiter = new SocketRateLimiter(
      {
        all: { capacity: 100, refillPerSec: 10 },
        heavy: { capacity: 3, refillPerSec: 1 },
      },
      () => t,
    );
    expect(limiter.allow('send_message')).toBe(true);
    expect(limiter.allow('send_message')).toBe(true);
    expect(limiter.allow('send_message')).toBe(true);
    expect(limiter.allow('send_message')).toBe(false);
    // Les évènements légers passent encore
    expect(limiter.allow('typing_start')).toBe(true);
    t += 1000;
    expect(limiter.allow('send_message')).toBe(true);
    expect(limiter.allow('send_message')).toBe(false);
  });
});

describe('LockAttempts', () => {
  it('bloque le compte après 5 erreurs, puis double le délai', () => {
    let t = 0;
    const a = new LockAttempts(5, 60_000, () => t);
    for (let i = 0; i < 4; i++) a.fail('u');
    expect(a.retryIn('u')).toBe(0);
    a.fail('u');
    expect(a.retryIn('u')).toBe(60_000);
    t += 60_000;
    expect(a.retryIn('u')).toBe(0);
    for (let i = 0; i < 5; i++) a.fail('u');
    expect(a.retryIn('u')).toBe(120_000);
    a.succeed('u');
    expect(a.retryIn('u')).toBe(0);
  });
});

describe('authSecretProblem', () => {
  it('refuse un secret absent, court ou d’exemple', () => {
    expect(authSecretProblem('')).toMatch(/manquant/);
    expect(authSecretProblem('court')).toMatch(/court/);
    expect(
      authSecretProblem('REMPLACE_PAR_UN_SECRET_64_CHARS_ALEATOIRE'),
    ).toMatch(/exemple/);
    expect(authSecretProblem('a'.repeat(64))).toBeNull();
  });
});

describe('storedFileName', () => {
  it('ne reconnaît que nos propres fichiers', () => {
    expect(storedFileName('/uploads/3f2a-b1.png')).toBe('3f2a-b1.png');
    expect(storedFileName('/uploads/../.env')).toBeNull();
    expect(storedFileName('/uploads/a/b.png')).toBeNull();
    expect(storedFileName('https://ailleurs.com/uploads/x.png')).toBeNull();
    expect(storedFileName(null)).toBeNull();
  });
});
