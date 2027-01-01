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
import { io, type Socket } from 'socket.io-client';

jest.setTimeout(60_000);

type Agent = { id: string; cookie: string };

const PORT = Number(process.env.E2E_MOD_PORT ?? 3198);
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

describe('Communautés : modération et signalements (intégration)', () => {
  let server: ChildProcess;
  const http = BASE;
  const run = randomUUID().slice(0, 8);

  async function signUp(name: string): Promise<Agent> {
    // better-auth limite les inscriptions à 3 par 10 s et par IP : on patiente
    for (let attempt = 0; ; attempt++) {
      const res = await request(http)
        .post('/api/auth/sign-up/email')
        .set('Origin', ORIGIN)
        .send({
          email: `${name}-${run}@test.local`,
          password: 'Motdepasse-solide-123',
          name,
          nickname: `${name}_${run}`,
        });
      if (res.status === 429 && attempt < 3) {
        await new Promise((r) => setTimeout(r, 10_500));
        continue;
      }
      expect(res.status).toBe(200);
      const cookies = res.headers['set-cookie'] as unknown as string[];
      return {
        id: (res.body as { user: { id: string } }).user.id,
        cookie: cookies.map((c) => c.split(';')[0]).join('; '),
      };
    }
  }

  const as = (a: Agent) => ({
    get: (url: string) => request(http).get(url).set('Cookie', a.cookie),
    post: (url: string, body?: object) =>
      request(http).post(url).set('Cookie', a.cookie).send(body),
    patch: (url: string, body?: object) =>
      request(http).patch(url).set('Cookie', a.cookie).send(body),
    delete: (url: string) => request(http).delete(url).set('Cookie', a.cookie),
  });

  const sockets: Socket[] = [];
  /** Envoie un sondage par le socket (chemin réel de l'appli) ; renvoie le statut. */
  async function sendPoll(a: Agent, conversationId: string): Promise<string> {
    const socket = io(BASE, {
      transports: ['websocket'],
      extraHeaders: { Cookie: a.cookie, Origin: ORIGIN },
    });
    sockets.push(socket);
    await new Promise<void>((resolve, reject) => {
      socket.once('connect', () => resolve());
      socket.once('connect_error', reject);
    });
    // Laisser le serveur finir l'authentification du socket
    await new Promise((r) => setTimeout(r, 300));
    const res = (await socket.timeout(5000).emitWithAck('send_poll', {
      conversationId,
      question: 'Pizza ?',
      options: ['Oui', 'Non'],
    })) as { status: string };
    socket.disconnect();
    return res.status;
  }

  let owner: Agent, mod: Agent, member: Agent, outsider: Agent;
  let communityId: string;
  let generalConv: string;
  let announceId: string;
  let announceConv: string;

  beforeAll(async () => {
    const entry = join(__dirname, '..', 'dist', 'src', 'main.js');
    if (!existsSync(entry)) throw new Error('Lancer `npm run build` avant');
    server = spawn(process.execPath, [entry], {
      env: {
        ...process.env,
        PORT: String(PORT),
        ALLOWED_ORIGINS: ORIGIN,
        BETTER_AUTH_URL: BASE,
        SMTP_USER: '',
        EMAIL_DOMAIN_CHECK: 'false',
        PLATFORM_ADMIN_EMAILS: `outsider-${run}@test.local`,
      },
      stdio: ['ignore', 'ignore', 'inherit'],
    });
    await waitForServer(server);

    owner = await signUp('owner');
    mod = await signUp('mod');
    member = await signUp('member');
    outsider = await signUp('outsider');

    const created = await as(owner)
      .post('/communities', { name: `Atelier ${run}` })
      .expect(201);
    communityId = (created.body as { id: string }).id;
    const link = await as(owner)
      .post(`/communities/${communityId}/invite-links`, {})
      .expect(201);
    const { token, code } = link.body as { token: string; code: string };
    expect(code).toMatch(/^[2-9A-HJKMNP-Z]{8}$/);

    // Le code court se tape à la main : minuscules, tiret et préfixe tolérés
    const typed = `sat ${code.slice(0, 4).toLowerCase()}-${code.slice(4)}`;
    const preview = await as(mod)
      .get(`/community-invitations/link/${encodeURIComponent(typed)}`)
      .expect(200);
    expect((preview.body as { state: string }).state).toBe('active');
    await as(mod)
      .post(`/community-invitations/link/${encodeURIComponent(typed)}/join`, {})
      .expect(201);
    await as(member)
      .post(`/community-invitations/link/${token}/join`, {})
      .expect(201);
    await as(owner)
      .patch(`/communities/${communityId}/members/${mod.id}/role`, {
        role: 'MODERATOR',
      })
      .expect(200);

    const detail = await as(owner)
      .get(`/communities/${communityId}`)
      .expect(200);
    const d = detail.body as {
      categories: { channels: { name: string; conversationId: string }[] }[];
    };
    generalConv = d.categories
      .flatMap((c) => c.channels)
      .find((c) => c.name === 'général')!.conversationId;
    const withAnnounce = await as(owner)
      .post(`/communities/${communityId}/channels`, {
        name: 'annonces',
        type: 'TEXT',
        announcement: true,
        topic: 'Les nouvelles importantes',
      })
      .expect(201);
    const ch = (
      withAnnounce.body as {
        channels: {
          id: string;
          name: string;
          conversationId: string;
          announcement: boolean;
        }[];
      }
    ).channels.find((c) => c.name === 'annonces')!;
    expect(ch.announcement).toBe(true);
    announceId = ch.id;
    announceConv = ch.conversationId;
  });

  afterAll(() => {
    sockets.forEach((so) => so.disconnect());
    server?.kill();
  });

  it('expose les droits de chacun dans le détail de la communauté', async () => {
    const asMember = await as(member)
      .get(`/communities/${communityId}`)
      .expect(200);
    const perms = (asMember.body as { myPermissions: Record<string, boolean> })
      .myPermissions;
    expect(perms.invite).toBe(true);
    expect(perms.kick).toBe(false);
    expect(perms.reviewReports).toBe(false);
    const asMod = await as(mod).get(`/communities/${communityId}`).expect(200);
    const modPerms = (asMod.body as { myPermissions: Record<string, boolean> })
      .myPermissions;
    expect(modPerms.kick).toBe(true);
    expect(modPerms.mute).toBe(true);
    expect(modPerms.ban).toBe(false);
  });

  it('réserve le salon d’annonces à l’équipe', async () => {
    expect(await sendPoll(member, announceConv)).toBe('error');
    expect(await sendPoll(mod, announceConv)).toBe('ok');
    // Repasser le salon en salon normal rouvre l'écriture
    await as(owner)
      .patch(`/communities/${communityId}/channels/${announceId}`, {
        announcement: false,
      })
      .expect(200);
    expect(await sendPoll(member, announceConv)).toBe('ok');
  });

  it('rend muet un membre pour un temps, puis lève la sourdine', async () => {
    await as(member)
      .post(`/communities/${communityId}/members/${mod.id}/mute`, {
        minutes: 10,
      })
      .expect(403);
    const muted = await as(mod)
      .post(`/communities/${communityId}/members/${member.id}/mute`, {
        minutes: 10,
      })
      .expect(201);
    const entry = (
      muted.body as {
        members: { user: { id: string }; mutedUntil: string | null }[];
      }
    ).members.find((m) => m.user.id === member.id)!;
    expect(new Date(entry.mutedUntil!).getTime()).toBeGreaterThan(Date.now());
    expect(await sendPoll(member, generalConv)).toBe('error');
    await as(mod)
      .post(`/communities/${communityId}/members/${member.id}/mute`, {
        minutes: 0,
      })
      .expect(201);
    expect(await sendPoll(member, generalConv)).toBe('ok');
  });

  it('envoie les signalements d’un membre à l’équipe de la communauté', async () => {
    // Un membre ordinaire ne voit pas la file
    await as(member).get(`/communities/${communityId}/reports`).expect(403);
    const created = await as(member)
      .post('/reports', {
        targetType: 'USER',
        userId: mod.id,
        communityId,
        reason: 'HARASSMENT',
        details: 'Messages insistants',
      })
      .expect(201);
    const reportId = (created.body as { id: string }).id;
    // Pas de doublon tant que le premier est ouvert
    const again = await as(member)
      .post('/reports', {
        targetType: 'USER',
        userId: mod.id,
        communityId,
        reason: 'HARASSMENT',
      })
      .expect(201);
    expect(again.body).toEqual({ id: reportId, duplicate: true });

    const queue = await as(owner)
      .get(`/communities/${communityId}/reports`)
      .expect(200);
    const rows = queue.body as {
      id: string;
      reason: string;
      reporter: { id: string };
    }[];
    expect(rows.map((r) => r.id)).toContain(reportId);

    await as(owner)
      .patch(`/communities/${communityId}/reports/${reportId}`, {
        status: 'RESOLVED',
        resolution: 'Averti en privé',
      })
      .expect(200);
    const closed = await as(owner)
      .get(`/communities/${communityId}/reports?status=closed`)
      .expect(200);
    expect((closed.body as { id: string }[]).map((r) => r.id)).toContain(
      reportId,
    );
    const mine = await as(member).get('/reports/mine').expect(200);
    expect(
      (mine.body as { id: string; status: string }[]).find(
        (r) => r.id === reportId,
      )?.status,
    ).toBe('RESOLVED');
  });

  it('envoie le signalement d’une communauté à la plateforme, pas à son équipe', async () => {
    const created = await as(member)
      .post('/reports', {
        targetType: 'COMMUNITY',
        communityId,
        reason: 'SCAM',
      })
      .expect(201);
    const reportId = (created.body as { id: string }).id;
    const queue = await as(owner)
      .get(`/communities/${communityId}/reports`)
      .expect(200);
    expect((queue.body as { id: string }[]).map((r) => r.id)).not.toContain(
      reportId,
    );

    await as(member).get('/reports/platform').expect(403);
    const access = await as(outsider).get('/reports/access').expect(200);
    expect(access.body).toEqual({ platformAdmin: true });
    const platform = await as(outsider).get('/reports/platform').expect(200);
    expect((platform.body as { id: string }[]).map((r) => r.id)).toContain(
      reportId,
    );
  });

  it('refuse un signalement hors de sa communauté ou contre soi-même', async () => {
    await as(outsider)
      .post('/reports', {
        targetType: 'USER',
        userId: member.id,
        communityId,
        reason: 'SPAM',
      })
      .expect(403);
    await as(member)
      .post('/reports', {
        targetType: 'USER',
        userId: member.id,
        reason: 'SPAM',
      })
      .expect(400);
  });

  it('transfère la propriété et garde l’ancien propriétaire en admin', async () => {
    await as(mod)
      .post(`/communities/${communityId}/transfer`, { userId: member.id })
      .expect(403);
    const res = await as(owner)
      .post(`/communities/${communityId}/transfer`, { userId: mod.id })
      .expect(201);
    const body = res.body as {
      ownerId: string;
      myRole: string;
      members: { role: string; user: { id: string } }[];
    };
    expect(body.ownerId).toBe(mod.id);
    expect(body.myRole).toBe('ADMIN');
    // L'ancien propriétaire peut maintenant quitter la communauté
    await as(owner).post(`/communities/${communityId}/leave`).expect(201);
  });

  it('donne la fiche d’un membre avec son parrain', async () => {
    const res = await as(mod)
      .get(`/communities/${communityId}/members/${member.id}`)
      .expect(200);
    const body = res.body as { role: string; invitedBy: { id: string } | null };
    expect(body.role).toBe('MEMBER');
    expect(body.invitedBy?.id).toBe(owner.id);
  });
});
