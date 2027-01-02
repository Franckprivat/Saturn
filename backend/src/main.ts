import 'dotenv/config'; // doit être en premier — charge backend/.env avant tout
import { NestFactory } from '@nestjs/core';
import { ExpressAdapter } from '@nestjs/platform-express';
import { RedisIoAdapter } from './common/redis-io.adapter';
import { ValidationPipe } from '@nestjs/common';
import { AppModule } from './app.module';
import helmet from 'helmet';
import * as express from 'express';
import { toNodeHandler } from 'better-auth/node';
import { auth, CLIENT_IP_HEADER } from './auth/better-auth.instance';
import { allowedWebOrigins, isTrustedOrigin } from './common/request-origin';
import { assertAuthSecret } from './auth/auth-secret';

/** Point d'entrée du serveur : Express + better-auth (/api/auth) + NestJS, avec CORS, anti-CSRF, en-têtes de sécurité et Socket.IO. */
async function bootstrap() {
  assertAuthSecret();
  const expressApp = express();
  // Ne pas annoncer la techno du serveur
  expressApp.disable('x-powered-by');

  // Derrière Nginx, req.ip vaut l'IP du conteneur Nginx : sans « trust proxy »,
  // tous les utilisateurs partagent le même quota du rate limiter.
  // Par défaut on ne fait confiance qu'aux proxys du réseau local (Docker).
  expressApp.set(
    'trust proxy',
    process.env.TRUST_PROXY ?? 'loopback, linklocal, uniquelocal',
  );

  // ── CORS en tout premier — avant better-auth et body parser ───────────────
  // NestJS app.enableCors() vient trop tard (après better-auth dans la stack)
  const allowedOrigins = allowedWebOrigins();

  expressApp.use(
    (
      req: express.Request,
      res: express.Response,
      next: express.NextFunction,
    ) => {
      const origin = req.headers.origin;
      if (origin && allowedOrigins.includes(origin)) {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Vary', 'Origin');
      }
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader(
        'Access-Control-Allow-Methods',
        'GET,POST,PUT,DELETE,PATCH,OPTIONS',
      );
      res.setHeader(
        'Access-Control-Allow-Headers',
        'Content-Type,Authorization,Cookie,Set-Cookie',
      );
      // Chrome Private Network Access — requis quand localhost:3000 appelle localhost:3001
      res.setHeader('Access-Control-Allow-Private-Network', 'true');

      if (req.method === 'OPTIONS') {
        res.status(204).end();
        return;
      }
      next();
    },
  );

  // ── Anti-CSRF : une requête qui modifie des données doit venir du site ou
  //    de l'appli. Un site piégé ne peut donc rien faire avec la session d'un
  //    visiteur, même si un navigateur envoyait quand même le cookie.
  expressApp.use(
    (
      req: express.Request,
      res: express.Response,
      next: express.NextFunction,
    ) => {
      const safe = ['GET', 'HEAD', 'OPTIONS'].includes(req.method);
      if (
        !safe &&
        !isTrustedOrigin(req.headers.origin, req.headers.host, allowedOrigins)
      ) {
        res.status(403).json({ statusCode: 403, message: 'Origine refusée' });
        return;
      }
      next();
    },
  );

  // ── Better-auth avant NestJS et avant body parser ─────────────────────────
  //    /api/auth → en local (npm run dev) comme via Nginx, qui conserve le chemin
  // Adresse du client pour better-auth (limite de requêtes, appareils connectés) :
  // req.ip suit « trust proxy » (X-Forwarded-For seulement depuis un proxy de
  // confiance), et marche aussi sans Nginx (appli mobile en direct sur le port
  // 3001). L'en-tête est toujours réécrit : un client ne peut pas le choisir.
  expressApp.use(
    '/api/auth',
    (
      req: express.Request,
      _res: express.Response,
      next: express.NextFunction,
    ) => {
      const ip = req.ip?.replace(/^::ffff:/, '');
      if (ip) req.headers[CLIENT_IP_HEADER] = ip;
      else delete req.headers[CLIENT_IP_HEADER];
      next();
    },
  );
  expressApp.use('/api/auth', toNodeHandler(auth));

  // ── Body parser pour les routes NestJS ────────────────────────────────────
  expressApp.use(express.json({ limit: '6mb' }));
  expressApp.use(express.urlencoded({ extended: true, limit: '6mb' }));

  // ── NestJS sur l'Express app existante ────────────────────────────────────
  const app = await NestFactory.create(
    AppModule,
    new ExpressAdapter(expressApp),
    {
      bodyParser: false,
    },
  );

  app.use(
    helmet({
      crossOriginEmbedderPolicy: false,
      contentSecurityPolicy: false,
      // Les fichiers uploadés (:3001/uploads) sont affichés par le front (:3000) :
      // le "same-origin" par défaut bloque l'embarquement <img>/<audio> cross-port.
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );

  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: false,
    }),
  );

  // CORS NestJS en redondance pour les routes NestJS
  app.enableCors({
    origin: allowedOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Cookie'],
  });

  // Plusieurs instances du backend : Socket.IO passe par Redis
  if (process.env.REDIS_URL) {
    const redisAdapter = new RedisIoAdapter(app);
    await redisAdapter.connectToRedis(process.env.REDIS_URL);
    app.useWebSocketAdapter(redisAdapter);
  }

  await app.listen(process.env.PORT ?? 3001);
}
void bootstrap();
