import 'dotenv/config';
import { betterAuth } from 'better-auth';
import { expo } from '@better-auth/expo';
import { Pool } from 'pg';
import * as nodemailer from 'nodemailer';
import {
  APIError,
  createAuthMiddleware,
  getSessionFromCtx,
} from 'better-auth/api';
import { DEMO_LOCKED_AUTH_PATHS, isDemoEmail } from '../demo/demo.config';
import {
  emailDomainAcceptsMail,
  emailDomainCheckEnabled,
  isValidEmailFormat,
  nicknameProblem,
  normalizeEmail,
  passwordErrorMessage,
  passwordProblems,
  PASSWORD_MAX_LENGTH,
} from './credential-rules';
import { sessionEvents } from './session-events';

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST || 'smtp.gmail.com',
  port: parseInt(process.env.SMTP_PORT || '587'),
  secure: false,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

/** E-mails transactionnels possibles seulement si SMTP est configuré. */
export const emailEnabled = Boolean(process.env.SMTP_USER);

/**
 * Vérification d'e-mail obligatoire à la connexion : opt-in (REQUIRE_EMAIL_VERIFICATION=true)
 * et seulement si SMTP est configuré, sinon plus personne ne pourrait se connecter.
 */
export const requireEmailVerification =
  emailEnabled && process.env.REQUIRE_EMAIL_VERIFICATION === 'true';

function emailLayout(title: string, text: string, url: string, cta: string) {
  return `
    <div style="font-family:sans-serif;max-width:480px;margin:auto;padding:32px;background:#080810;color:#fff;border-radius:16px;">
      <h2 style="color:#A016D9;margin-bottom:8px;">Saturn</h2>
      <h3 style="margin-bottom:16px;">${title}</h3>
      <p style="color:#aaa;margin-bottom:24px;">${text}</p>
      <a href="${url}" style="display:inline-block;background:linear-gradient(135deg,#A016D9,#CF11BC);color:#fff;text-decoration:none;padding:14px 28px;border-radius:12px;font-weight:700;">
        ${cta}
      </a>
      <p style="color:#555;margin-top:24px;font-size:12px;">Si tu n'es pas à l'origine de cette demande, ignore cet email.</p>
    </div>
  `;
}

/**
 * Origines de l'application mobile : son schéma (saturn://) et, hors
 * production, Expo Go (exp://) pour le développement sur téléphone.
 */
const mobileOrigins = [
  `${process.env.MOBILE_APP_SCHEME || 'saturn'}://`,
  ...(process.env.NODE_ENV === 'production' ? [] : ['exp://']),
];

/** En-tête interne qui porte l'adresse du client jusqu'à better-auth (voir main.ts). */
export const CLIENT_IP_HEADER = 'x-saturn-client-ip';

const pool = new Pool({
  connectionString: process.env.BETTER_AUTH_DATABASE_URL,
});

/** Utilisateur dont le pseudo est `nickname` (sans tenir compte de la casse). */
async function findUserByNickname(
  nickname: string,
): Promise<{ id: string; email: string } | null> {
  const { rows } = await pool.query<{ id: string; email: string }>(
    'SELECT "id", "email" FROM "user" WHERE lower("nickname") = lower($1) ORDER BY "createdAt" LIMIT 1',
    [nickname.trim()],
  );
  return rows[0] ?? null;
}

/** Pseudo libre dérivé de `base` (« jean », puis « jean2 », « jean3 »…). */
async function availableNickname(base: string): Promise<string> {
  const root = base.replace(/[^\p{L}\p{N}_.-]/gu, '').slice(0, 26) || 'membre';
  for (let i = 1; i < 1000; i++) {
    const candidate = i === 1 ? root : `${root}${i}`;
    if (!(await findUserByNickname(candidate))) return candidate;
  }
  return `${root}${Date.now().toString(36)}`;
}

/** Adresse qui ne correspond à aucun compte : un pseudo inconnu échoue comme un mauvais mot de passe. */
const UNKNOWN_LOGIN_EMAIL = 'pseudo-inconnu@saturn.invalid';

function badRequest(message: string): never {
  // APIError hérite bien d'Error, mais son typage (better-call) est opaque pour le linter
  // eslint-disable-next-line @typescript-eslint/only-throw-error
  throw new APIError('BAD_REQUEST', { message });
}

function checkPassword(password: unknown) {
  const problems = passwordProblems(password);
  if (problems.length) badRequest(passwordErrorMessage(problems));
}

/** Routes où l'utilisateur choisit un nouveau mot de passe (champ newPassword). */
const NEW_PASSWORD_PATHS = [
  '/change-password',
  '/reset-password',
  '/set-password',
];

export const auth = betterAuth({
  database: pool,
  secret: process.env.BETTER_AUTH_SECRET,
  trustedOrigins: [
    ...(process.env.ALLOWED_ORIGINS
      ? process.env.ALLOWED_ORIGINS.split(',').map((o) => o.trim())
      : ['http://localhost:3000']),
    ...mobileOrigins,
  ],
  // Application mobile (frontend-mobile) : le client Expo envoie son origine
  // dans l'en-tête expo-origin et stocke le cookie de session lui-même.
  plugins: [expo()],
  session: {
    modelName: 'session',
    expiresIn: 60 * 60 * 24 * 7, // 7 jours
    updateAge: 60 * 60 * 24, // renouvelle si > 1 jour restant
    // Pas de cache de session dans un cookie : chaque requête vérifie la
    // session en base, donc une déconnexion ou une révocation est immédiate
    // (avec le cache, un cookie restait valable jusqu'à 5 minutes).
    cookieCache: { enabled: false },
  },
  emailAndPassword: {
    enabled: true,
    // Les règles complètes (10 caractères, majuscule, chiffre, symbole…) sont
    // vérifiées dans hooks.before ; ce minimum ne sert que de filet.
    minPasswordLength: 8,
    maxPasswordLength: PASSWORD_MAX_LENGTH,
    sendResetPassword: async ({ user, url }) => {
      if (!process.env.SMTP_USER) {
        // Sans SMTP, aucun e-mail ne part : le signaler dans les logs
        console.warn(
          `[auth] Reset de mot de passe demandé pour ${user.id} mais SMTP_USER n'est pas configuré`,
        );
        return;
      }
      await transporter.sendMail({
        from: `"Saturn" <${process.env.SMTP_USER}>`,
        to: user.email,
        subject: 'Réinitialisation de ton mot de passe — Saturn',
        html: emailLayout(
          'Réinitialise ton mot de passe',
          'Clique sur le bouton ci-dessous pour créer un nouveau mot de passe. Ce lien expire dans 1 heure.',
          url,
          'Réinitialiser mon mot de passe',
        ),
      });
    },
    requireEmailVerification,
  },
  emailVerification: {
    // Sans SMTP, pas d'e-mail de vérification (rien ne partirait)
    sendOnSignUp: emailEnabled,
    sendOnSignIn: emailEnabled,
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user, url }) => {
      if (!emailEnabled) return;
      await transporter.sendMail({
        from: `"Saturn" <${process.env.SMTP_USER}>`,
        to: user.email,
        subject: 'Confirme ton adresse e-mail — Saturn',
        html: emailLayout(
          'Confirme ton adresse e-mail',
          'Clique sur le bouton ci-dessous pour confirmer ton adresse et activer ton compte.',
          url,
          'Confirmer mon adresse',
        ),
      });
    },
  },
  baseURL: process.env.BETTER_AUTH_URL || 'http://localhost:3001',
  // Les routes better-auth sont montées avant NestJS et échappent au ThrottlerGuard :
  // rate limit natif toujours actif (par défaut seulement si NODE_ENV=production).
  // Les routes sensibles (/sign-in, /sign-up, /forget-password…) ont des règles
  // plus strictes intégrées à better-auth.
  rateLimit: {
    enabled: true,
    window: 60,
    max: 100,
    customRules: {
      // Lecture de session appelée à chaque page par le frontend : la limiter
      // renvoyait des 429 à un utilisateur qui navigue (ou à un bureau derrière
      // une seule IP). Elle ne permet ni de deviner un mot de passe ni d'envoyer d'e-mail.
      '/get-session': false,
    },
  },
  advanced: {
    // Posé par main.ts à partir de req.ip (« trust proxy ») pour chaque requête
    ipAddress: { ipAddressHeaders: [CLIENT_IP_HEADER] },
  },
  user: {
    modelName: 'user',
    additionalFields: {
      firstName: { type: 'string', required: false, input: true },
      lastName: { type: 'string', required: false, input: true },
      nickname: { type: 'string', required: false, input: true },
    },
  },
  account: { modelName: 'account' },
  databaseHooks: {
    // Session supprimée (déconnexion, révocation, reset du mot de passe) :
    // ses sockets temps réel sont fermés (chat.gateway.ts)
    session: {
      delete: {
        after: (session) => {
          sessionEvents.emit('ended', session.id);
          return Promise.resolve();
        },
      },
    },
    user: {
      create: {
        // Le pseudo sert de nom affiché partout (l'e-mail n'est plus exposé
        // aux autres utilisateurs) : on garantit qu'il est toujours rempli.
        // Le pseudo sert aussi à se connecter : il doit être unique.
        before: async (user) => {
          const nickname = (user as { nickname?: string | null }).nickname;
          const wanted = nickname?.trim();
          return {
            data: {
              ...user,
              nickname:
                wanted && !(await findUserByNickname(wanted))
                  ? wanted
                  : await availableNickname(
                      wanted || user.name?.trim() || user.email.split('@')[0],
                    ),
            },
          };
        },
      },
    },
  },
  verification: { modelName: 'verification' },
  hooks: {
    // Compte démo partagé : personne ne doit pouvoir en changer l'accès.
    before: createAuthMiddleware(async (ctx) => {
      const body = (ctx.body ?? {}) as Record<string, unknown>;

      // Connexion avec l'e-mail ou le pseudo : un identifiant sans « @ » est
      // un pseudo, remplacé par l'e-mail du compte avant la connexion.
      if (ctx.path === '/sign-in/email' && typeof body.email === 'string') {
        const login = body.email.trim();
        if (login && !login.includes('@')) {
          const user = await findUserByNickname(login);
          return {
            context: {
              body: { ...body, email: user?.email ?? UNKNOWN_LOGIN_EMAIL },
            },
          };
        }
        return;
      }

      // Inscription : e-mail valide et joignable, mot de passe robuste, pseudo libre
      if (ctx.path === '/sign-up/email' && !isDemoEmail(body.email)) {
        if (!isValidEmailFormat(body.email))
          badRequest('Adresse e-mail invalide (exemple : jean@exemple.com).');
        const email = normalizeEmail(body.email);
        if (emailDomainCheckEnabled() && !(await emailDomainAcceptsMail(email)))
          badRequest(
            `Le domaine « ${email.split('@')[1]} » ne reçoit pas d'e-mails : vérifie ton adresse.`,
          );
        checkPassword(body.password);
        const problem = nicknameProblem(body.nickname);
        if (problem) badRequest(`${problem}.`);
        const nickname = (body.nickname as string).trim();
        if (await findUserByNickname(nickname))
          badRequest('Ce pseudo est déjà pris, choisis-en un autre.');
        return { context: { body: { ...body, email, nickname } } };
      }

      let email: unknown;
      if (ctx.path === '/request-password-reset') {
        email = (ctx.body as { email?: unknown } | undefined)?.email;
      } else if (DEMO_LOCKED_AUTH_PATHS.includes(ctx.path)) {
        email = (await getSessionFromCtx(ctx))?.user.email;
      }
      if (isDemoEmail(email)) {
        // APIError hérite bien d'Error, mais son typage (better-call) est opaque pour le linter
        // eslint-disable-next-line @typescript-eslint/only-throw-error
        throw new APIError('FORBIDDEN', {
          message: 'Action désactivée pour le compte démo',
        });
      }

      if (NEW_PASSWORD_PATHS.includes(ctx.path))
        checkPassword(body.newPassword);
      if (ctx.path === '/change-email' && !isValidEmailFormat(body.newEmail))
        badRequest('Adresse e-mail invalide (exemple : jean@exemple.com).');

      // Le pseudo se change normalement via PATCH /users/me, mais better-auth
      // accepte aussi ce champ : mêmes règles et même unicité.
      if (ctx.path === '/update-user' && body.nickname !== undefined) {
        const problem = nicknameProblem(body.nickname);
        if (problem) badRequest(`${problem}.`);
        const taken = await findUserByNickname(body.nickname as string);
        const me = (await getSessionFromCtx(ctx))?.user.id;
        if (taken && taken.id !== me)
          badRequest('Ce pseudo est déjà pris, choisis-en un autre.');
      }
    }),
  },
});
