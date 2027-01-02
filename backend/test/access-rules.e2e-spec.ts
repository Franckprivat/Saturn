/**
 * Tests d'intégration des règles d'accès : vrai serveur (dist/src/main.js),
 * vraie base Postgres, vrai better-auth. Prérequis : `npm run build`, une base
 * de test migrée (`npx prisma migrate deploy`) et DATABASE_URL,
 * BETTER_AUTH_DATABASE_URL, BETTER_AUTH_SECRET définis. Puis `npm run test:e2e`.
 */
import { ChildProcess, spawn } from 'child_process';
import { existsSync } from 'fs';
import { join } from 'path';
import { randomUUID } from 'crypto';
import * as request from 'supertest';
import { Pool } from 'pg';
import { io, type Socket } from 'socket.io-client';

jest.setTimeout(60_000);

type Agent = { id: string; cookie: string };

const PORT = Number(process.env.E2E_PORT ?? 3199);
const BASE = `http://127.0.0.1:${PORT}`;
const ORIGIN = 'http://localhost:3000';

async function waitForServer(server: ChildProcess) {
  for (let i = 0; i < 100; i++) {
    if (server.exitCode !== null) throw new Error('Le serveur a quitté');
    try {
      const res = await fetch(`${BASE}/health`);
      if (res.ok) return;
    } catch {
      /* pas encore prêt */
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error('Serveur injoignable');
}

describe('Règles d’accès (intégration)', () => {
  let server: ChildProcess;
  let pool: Pool;
  const http = BASE;
  const run = randomUUID().slice(0, 8);

  async function signUp(name: string): Promise<Agent> {
    const res = await request(http)
      .post('/api/auth/sign-up/email')
      .set('Origin', ORIGIN)
      .send({
        email: `${name}-${run}@test.local`,
        password: 'Motdepasse-solide-123',
        name,
        // Le pseudo est unique : un par exécution
        nickname: `${name}_${run}`,
      })
      .expect(200);
    const cookies = res.headers['set-cookie'] as unknown as string[];
    return {
      id: (res.body as { user: { id: string } }).user.id,
      cookie: cookies.map((c) => c.split(';')[0]).join('; '),
    };
  }

  const as = (a: Agent) => ({
    get: (url: string) => request(http).get(url).set('Cookie', a.cookie),
    post: (url: string, body?: object) =>
      request(http).post(url).set('Cookie', a.cookie).send(body),
    patch: (url: string, body?: object) =>
      request(http).patch(url).set('Cookie', a.cookie).send(body),
    delete: (url: string) => request(http).delete(url).set('Cookie', a.cookie),
  });

  async function befriend(a: Agent, b: Agent) {
    const req = await as(a)
      .post('/friends/requests', { addresseeId: b.id })
      .expect(201);
    await as(b)
      .post(`/friends/requests/${(req.body as { id: string }).id}/accept`)
      .expect(201);
  }

  let alice: Agent, bob: Agent, carol: Agent;
  let groupId: string;

  beforeAll(async () => {
    const entry = join(__dirname, '..', 'dist', 'src', 'main.js');
    if (!existsSync(entry)) throw new Error('Lancer `npm run build` avant');
    for (const key of [
      'DATABASE_URL',
      'BETTER_AUTH_DATABASE_URL',
      'BETTER_AUTH_SECRET',
    ]) {
      if (!process.env[key])
        throw new Error(`${key} manquant pour les tests d'intégration`);
    }
    server = spawn(process.execPath, [entry], {
      env: {
        ...process.env,
        PORT: String(PORT),
        ALLOWED_ORIGINS: ORIGIN,
        BETTER_AUTH_URL: BASE,
        SMTP_USER: '',
        // Adresses en .local, sans DNS : pas de vérification du domaine
        EMAIL_DOMAIN_CHECK: 'false',
      },
      stdio: ['ignore', 'ignore', 'inherit'],
    });
    await waitForServer(server);
    pool = new Pool({ connectionString: process.env.DATABASE_URL });

    alice = await signUp('alice');
    bob = await signUp('bob');
    carol = await signUp('carol');
    await befriend(alice, bob);
    await befriend(alice, carol);

    const group = await as(alice)
      .post('/conversations/group', { name: 'Projet', memberIds: [bob.id] })
      .expect(201);
    groupId = (group.body as { id: string }).id;
  });

  afterAll(async () => {
    await pool?.end();
    server?.kill();
  });

  it('refuse toute route sans session, sauf les routes publiques', async () => {
    await request(http).get('/conversations').expect(401);
    await request(http).get('/users/me').expect(401);
    await request(http).post('/upload').expect(401);
    await request(http).get('/health').expect(200);
  });

  it('ignore les champs non autorisés sur le profil (mass assignment)', async () => {
    const res = await as(alice)
      .patch('/users/me', {
        email: 'pirate@evil.test',
        emailVerified: true,
        bio: 'ok',
      })
      .expect(200);
    const me = await as(alice).get('/users/me').expect(200);
    expect((me.body as { email: string }).email).toBe(
      `alice-${run}@test.local`,
    );
    expect((res.body as { bio: string }).bio).toBe('ok');
  });

  it("interdit l'accès à un groupe dont on n'est pas membre", async () => {
    await as(carol).get(`/conversations/${groupId}`).expect(403);
    await as(carol).get(`/conversations/${groupId}/messages`).expect(403);
  });

  it("n'expose pas les e-mails des autres membres", async () => {
    const res = await as(bob).get(`/conversations/${groupId}`).expect(200);
    expect(JSON.stringify(res.body)).not.toContain('@test.local');
  });

  it('ne montre un chuchotement qu’à ses destinataires', async () => {
    await as(alice)
      .post(`/conversations/${groupId}/members`, { memberIds: [carol.id] })
      .expect(201);
    // L'envoi passe par le socket : on insère le chuchotement directement en base
    await pool.query(
      `INSERT INTO "Message" (id, content, "senderId", "conversationId", "whisperTo", "isWhisper")
       VALUES ($1, 'secret pour Bob', $2, $3, $4, true)`,
      [randomUUID(), alice.id, groupId, [bob.id]],
    );

    const seenBy = async (a: Agent) => {
      const res = await as(a)
        .get(`/conversations/${groupId}/messages`)
        .expect(200);
      return JSON.stringify(res.body).includes('secret pour Bob');
    };
    expect(await seenBy(bob)).toBe(true);
    expect(await seenBy(alice)).toBe(true);
    expect(await seenBy(carol)).toBe(false);
  });

  it('protège le créateur du groupe face aux autres admins', async () => {
    await as(alice)
      .patch(`/conversations/${groupId}/members/${bob.id}/role`, {
        role: 'ADMIN',
      })
      .expect(200);
    await as(bob)
      .delete(`/conversations/${groupId}/members/${alice.id}`)
      .expect(403);
    await as(bob)
      .patch(`/conversations/${groupId}/members/${alice.id}/role`, {
        role: 'MEMBER',
      })
      .expect(403);
    await as(bob).delete(`/conversations/${groupId}`).expect(403);
    // Un admin peut toujours gérer un simple membre
    await as(bob)
      .delete(`/conversations/${groupId}/members/${carol.id}`)
      .expect(200);
  });

  it('trie les conversations par dernier message (trigger SQL)', async () => {
    const other = await as(alice)
      .post('/conversations/group', { name: 'Autre', memberIds: [bob.id] })
      .expect(201);
    const otherId = (other.body as { id: string }).id;
    let list = await as(alice).get('/conversations').expect(200);
    expect((list.body as { id: string }[])[0].id).toBe(otherId);

    await pool.query(
      `INSERT INTO "Message" (id, content, "senderId", "conversationId") VALUES ($1, 'relance', $2, $3)`,
      [randomUUID(), bob.id, groupId],
    );
    list = await as(alice).get('/conversations?limit=1').expect(200);
    expect((list.body as { id: string }[]).map((c) => c.id)).toEqual([groupId]);
    await as(alice).get('/conversations?limit=0').expect(400);
  });

  it('valide les entrées (DTO) et rejette les rôles inconnus', async () => {
    await as(alice)
      .patch(`/conversations/${groupId}/members/${bob.id}/role`, {
        role: 'OWNER',
      })
      .expect(400);
    await as(alice)
      .post('/conversations/group', { name: '', memberIds: [] })
      .expect(400);
  });

  it("empêche un banni de revenir par un lien d'invitation", async () => {
    const community = await as(alice)
      .post('/communities', { name: `Club ${run}` })
      .expect(201);
    const communityId = (community.body as { id: string }).id;
    const link = await as(alice)
      .post(`/communities/${communityId}/invite-links`, {})
      .expect(201);
    const token = (link.body as { token: string }).token;

    await as(carol)
      .post(`/community-invitations/link/${token}/join`, {})
      .expect(201);
    await as(alice)
      .post(`/communities/${communityId}/bans`, { userId: carol.id })
      .expect(201);
    await as(carol)
      .post(`/community-invitations/link/${token}/join`, {})
      .expect(403);
    await as(carol).post(`/communities/join/${token}`, {}).expect(403);
    await as(carol).get(`/communities/${communityId}`).expect(403);
  });
  it('garde les messages importants (étoile) propres à chacun', async () => {
    const dm = await as(alice)
      .post('/conversations/dm', { userId: bob.id })
      .expect(201);
    const dmId = (dm.body as { id: string }).id;
    const messageId = randomUUID();
    await pool.query(
      `INSERT INTO "Message" (id, content, "senderId", "conversationId")
       VALUES ($1, 'à retenir', $2, $3)`,
      [messageId, bob.id, dmId],
    );

    await as(alice).post(`/starred/${messageId}`).expect(201);
    // Deux fois : pas de doublon
    await as(alice).post(`/starred/${messageId}`).expect(201);
    const mine = await as(alice)
      .get(`/starred?conversationId=${dmId}`)
      .expect(200);
    expect(
      (mine.body as { message: { id: string } }[]).map((s) => s.message.id),
    ).toEqual([messageId]);
    // L'étoile d'Alice n'apparaît pas chez Bob
    const his = await as(bob).get('/starred').expect(200);
    expect(his.body).toEqual([]);
    // Carol n'a pas accès à la discussion
    await as(carol).post(`/starred/${messageId}`).expect(403);

    await as(alice).delete(`/starred/${messageId}`).expect(200);
    const after = await as(alice).get('/starred').expect(200);
    expect(after.body).toEqual([]);
  });

  it('renvoie une erreur lisible quand un message est refusé (socket)', async () => {
    const socket: Socket = io(BASE, {
      transports: ['websocket'],
      extraHeaders: { Cookie: alice.cookie, Origin: ORIGIN },
    });
    try {
      await new Promise<void>((resolve, reject) => {
        socket.once('connect', () => resolve());
        socket.once('connect_error', reject);
      });
      const send = (payload: object) =>
        socket.timeout(5000).emitWithAck('send_message', payload) as Promise<{
          status?: string;
          message?: string;
          id?: string;
        }>;

      // Message normal dans un groupe : l'accusé renvoie le message créé
      const ok = await send({ conversationId: groupId, content: 'Bonjour' });
      expect(ok.id).toBeDefined();

      // Trop long : refus explicite dans l'accusé (avant : aucune réponse)
      const tooLong = await send({
        conversationId: groupId,
        content: 'x'.repeat(4001),
      });
      expect(tooLong.status).toBe('error');
      expect(tooLong.message).toContain('trop long');

      // Discussion privée avec quelqu'un qui nous a bloqués
      const dm = await as(alice)
        .post('/conversations/dm', { userId: carol.id })
        .expect(201);
      await as(carol).post(`/friends/block/${alice.id}`).expect(201);
      const blocked = await send({
        conversationId: (dm.body as { id: string }).id,
        content: 'Tu es là ?',
      });
      expect(blocked).toEqual({
        status: 'error',
        message: 'Vous ne pouvez pas envoyer de message à cet utilisateur',
      });
    } finally {
      socket.disconnect();
    }
  });

  // Connexion Socket.IO réelle, comme l'appli
  async function connect(a: Agent): Promise<Socket> {
    const socket = io(BASE, {
      transports: ['websocket'],
      extraHeaders: { Cookie: a.cookie, Origin: ORIGIN },
    });
    await new Promise<void>((resolve, reject) => {
      socket.once('connect', () => resolve());
      socket.once('connect_error', reject);
    });
    return socket;
  }
  type Ack = { status?: string; message?: string; id?: string };
  const sendOn = (socket: Socket, payload?: object) =>
    (payload === undefined
      ? socket.timeout(5000).emitWithAck('send_message')
      : socket
          .timeout(5000)
          .emitWithAck('send_message', payload)) as Promise<Ack>;

  it('répond même à une requête d’envoi vide (socket)', async () => {
    const socket = await connect(alice);
    try {
      const res = await sendOn(socket);
      expect(res.status).toBe('error');
    } finally {
      socket.disconnect();
    }
  });

  it('renvoie le refus dans l’accusé dans un salon de communauté (socket)', async () => {
    const community = await as(alice)
      .post('/communities', { name: `Salons ${run}` })
      .expect(201);
    const communityId = (community.body as { id: string }).id;
    const detail = await as(alice)
      .post(`/communities/${communityId}/channels`, {
        name: 'annonces',
        type: 'TEXT',
        announcement: true,
      })
      .expect(201);
    const channel = (
      detail.body as {
        channels: { name: string; conversationId: string | null }[];
      }
    ).channels.find((c) => c.name === 'annonces');
    const conversationId = channel!.conversationId!;
    const link = await as(alice)
      .post(`/communities/${communityId}/invite-links`, {})
      .expect(201);
    await as(bob)
      .post(
        `/community-invitations/link/${(link.body as { token: string }).token}/join`,
        {},
      )
      .expect(201);

    const owner = await connect(alice);
    const member = await connect(bob);
    try {
      // Salon d'annonces : un simple membre ne peut pas écrire
      const refused = await sendOn(member, {
        conversationId,
        content: 'Salut',
      });
      expect(refused.status).toBe('error');
      expect(refused.message).toBeTruthy();
      // Trop long, même pour la propriétaire
      const tooLong = await sendOn(owner, {
        conversationId,
        content: 'x'.repeat(4001),
      });
      expect(tooLong.status).toBe('error');
      expect(tooLong.message).toContain('trop long');
      // Message accepté : l'accusé renvoie le message créé
      const ok = await sendOn(owner, { conversationId, content: 'Bienvenue' });
      expect(ok.id).toBeDefined();
    } finally {
      owner.disconnect();
      member.disconnect();
    }
  });

  it('ne crée pas deux fois un message renvoyé avec la même clé (socket)', async () => {
    const sender = await connect(alice);
    const receiver = await connect(bob);
    try {
      await receiver
        .timeout(5000)
        .emitWithAck('join_conversation', { conversationId: groupId });
      const received: string[] = [];
      receiver.on('new_message', (m: { id: string; content: string }) => {
        if (m.content === `Une seule fois ${run}`) received.push(m.id);
      });

      const clientId = randomUUID();
      const payload = {
        conversationId: groupId,
        content: `Une seule fois ${run}`,
        clientId,
      };
      // Premier envoi, puis nouvel essai (ex. après un délai dépassé)
      const first = await sendOn(sender, payload);
      const retry = await sendOn(sender, payload);
      expect(first.id).toBeDefined();
      expect(retry.id).toBe(first.id);

      // Deux envois simultanés de la même clé : toujours un seul message
      const clientId2 = randomUUID();
      const [a, b] = await Promise.all([
        sendOn(sender, { ...payload, clientId: clientId2 }),
        sendOn(sender, { ...payload, clientId: clientId2 }),
      ]);
      expect(a.id).toBeDefined();
      expect(b.id).toBe(a.id);

      const rows = await pool.query(
        'SELECT id FROM "Message" WHERE "conversationId" = $1 AND content = $2',
        [groupId, payload.content],
      );
      expect(rows.rowCount).toBe(2);
      await new Promise((r) => setTimeout(r, 300));
      expect(received.sort()).toEqual([first.id, a.id].sort());
    } finally {
      sender.disconnect();
      receiver.disconnect();
    }
  });

  it('coupe immédiatement une session déconnectée ou révoquée (API et socket)', async () => {
    // Carol, déjà inscrite (l'inscription est limitée à 3 par 10 s)
    const dave = carol;
    const signIn = async (): Promise<Agent> => {
      const res = await request(http)
        .post('/api/auth/sign-in/email')
        .set('Origin', ORIGIN)
        .send({
          email: `carol-${run}@test.local`,
          password: 'Motdepasse-solide-123',
        })
        .expect(200);
      const cookies = res.headers['set-cookie'] as unknown as string[];
      return {
        id: dave.id,
        cookie: cookies.map((c) => c.split(';')[0]).join('; '),
      };
    };
    const phone = await signIn();
    const laptop = await signIn();

    const sockets: Socket[] = [];
    const connect = async (a: Agent) => {
      const socket = io(BASE, {
        transports: ['websocket'],
        reconnection: false,
        extraHeaders: { Cookie: a.cookie, Origin: ORIGIN },
      });
      sockets.push(socket);
      await new Promise<void>((resolve, reject) => {
        socket.once('connect', () => resolve());
        socket.once('connect_error', reject);
      });
      return socket;
    };
    const disconnected = (socket: Socket) =>
      new Promise<boolean>((resolve) => {
        if (!socket.connected) return resolve(true);
        socket.once('disconnect', () => resolve(true));
        setTimeout(() => resolve(false), 3000);
      });
    try {
      const [sDave, sPhone, sLaptop, sBob] = await Promise.all(
        [dave, phone, laptop, bob].map(connect),
      );

      // Déconnexion du téléphone : son cookie (cache de session compris) ne
      // vaut plus rien, tout de suite, et son socket est fermé.
      await request(http)
        .post('/api/auth/sign-out')
        .set('Cookie', phone.cookie)
        .set('Origin', ORIGIN)
        .send({})
        .expect(200);
      await as(phone).get('/users/me').expect(401);
      expect(await disconnected(sPhone)).toBe(true);
      await as(laptop).get('/users/me').expect(200);
      expect(sLaptop.connected).toBe(true);

      // « Déconnecter les autres appareils » : l'ordinateur est coupé
      await request(http)
        .post('/api/auth/revoke-other-sessions')
        .set('Cookie', dave.cookie)
        .set('Origin', ORIGIN)
        .send({})
        .expect(200);
      await as(laptop).get('/users/me').expect(401);
      expect(await disconnected(sLaptop)).toBe(true);

      // La session qui a révoqué et celles des autres restent valides
      await as(dave).get('/users/me').expect(200);
      await as(bob).get('/users/me').expect(200);
      expect(sDave.connected).toBe(true);
      expect(sBob.connected).toBe(true);
    } finally {
      sockets.forEach((so) => so.disconnect());
    }
  });
});
