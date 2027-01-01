import {
  ForbiddenException,
  GoneException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createHmac, randomBytes, timingSafeEqual } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { FriendsService } from '../friends/friends.service';
import { MessagesService } from '../messages/messages.service';

/** Durée de vie d'un QR code : un nouveau est généré à chaque ouverture. */
export const QR_TTL_MS = 5 * 60_000;
/** Délai laissé après expiration pour finir l'ajout (connexion, inscription…). */
const ADD_GRACE_MS = 15 * 60_000;

const LINK_TOKEN = /^[A-Za-z0-9_-]{12,32}$/;

export type Relation =
  | 'self'
  | 'friend'
  | 'pending_sent'
  | 'pending_received'
  | 'blocked'
  | 'none';

/** Ce que voit la personne qui ouvre le lien ou scanne le QR code. */
export interface SharedProfile {
  nickname: string;
  image: string | null;
  avatarColor: string | null;
  bio: string | null;
  /** Uniquement pour un visiteur connecté. */
  id?: string;
  relation?: Relation;
}

function newLinkToken() {
  return randomBytes(9).toString('base64url'); // 12 caractères, 72 bits
}

function displayName(u: {
  nickname?: string | null;
  name?: string | null;
  email?: string | null;
}) {
  return (
    u.nickname?.trim() ||
    u.name?.trim() ||
    u.email?.split('@')[0] ||
    'Utilisateur Saturn'
  );
}

/**
 * Partage du profil.
 *
 * - Le **lien** (`/u/<jeton>`) est stable : on peut le copier, l'envoyer, le
 *   mettre dans une bio. Le réinitialiser rend l'ancien inutilisable.
 * - Le **QR code** est un jeton signé, dérivé du lien, qui expire après
 *   quelques minutes : une photo du code ne sert plus le lendemain. Il est
 *   recréé à chaque ouverture de la fenêtre de partage, sans rien stocker.
 *   Réinitialiser le lien invalide aussi tous les QR codes déjà affichés.
 */
@Injectable()
export class ProfileShareService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly friends: FriendsService,
    private readonly messages: MessagesService,
  ) {}

  private secret() {
    const s = process.env.BETTER_AUTH_SECRET;
    if (!s && process.env.NODE_ENV === 'production') {
      throw new Error('BETTER_AUTH_SECRET manquant');
    }
    return s || 'saturn-dev-secret';
  }

  private sign(payload: string) {
    return createHmac('sha256', this.secret())
      .update(`profile-qr:${payload}`)
      .digest('base64url')
      .slice(0, 22);
  }

  /** Adresse du site : la première origine autorisée (celle du front). */
  webOrigin() {
    const first = (process.env.ALLOWED_ORIGINS || '')
      .split(',')
      .map((o) => o.trim())
      .find(Boolean);
    return (first || 'http://localhost:3000').replace(/\/+$/, '');
  }

  url(token: string) {
    return `${this.webOrigin()}/u/${token}`;
  }

  private async ensureLinkToken(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { shareToken: true },
    });
    if (!user) throw new NotFoundException('Utilisateur introuvable');
    if (user.shareToken) return user.shareToken;
    return this.writeNewToken(userId);
  }

  private async writeNewToken(userId: string) {
    const shareToken = newLinkToken();
    await this.prisma.user.update({
      where: { id: userId },
      data: { shareToken },
    });
    return shareToken;
  }

  async getLink(userId: string) {
    const token = await this.ensureLinkToken(userId);
    return { token, url: this.url(token) };
  }

  async resetLink(userId: string) {
    const token = await this.writeNewToken(userId);
    return { token, url: this.url(token) };
  }

  async createQr(userId: string) {
    const link = await this.ensureLinkToken(userId);
    const expiresAt = Date.now() + QR_TTL_MS;
    const exp = Math.floor(expiresAt / 1000).toString(36);
    const token = `${link}.${exp}.${this.sign(`${link}.${exp}`)}`;
    return {
      token,
      url: this.url(token),
      expiresAt: new Date(expiresAt).toISOString(),
      ttlSeconds: QR_TTL_MS / 1000,
    };
  }

  /** Jeton de lien ou de QR → jeton de lien, en vérifiant signature et expiration. */
  private parse(token: string, graceMs = 0): string {
    const parts = token.split('.');
    if (parts.length === 1 && LINK_TOKEN.test(token)) return token;
    if (parts.length !== 3) throw new NotFoundException('Lien invalide');
    const [link, exp, sig] = parts;
    if (!LINK_TOKEN.test(link) || !/^[0-9a-z]{1,10}$/.test(exp)) {
      throw new NotFoundException('Lien invalide');
    }
    const expected = Buffer.from(this.sign(`${link}.${exp}`));
    const given = Buffer.from(sig);
    if (expected.length !== given.length || !timingSafeEqual(expected, given)) {
      throw new NotFoundException('Lien invalide');
    }
    if (parseInt(exp, 36) * 1000 + graceMs < Date.now()) {
      throw new GoneException(
        'Ce QR code a expiré. Demande à ton ami d’en afficher un nouveau.',
      );
    }
    return link;
  }

  private async findOwner(token: string, graceMs = 0) {
    const shareToken = this.parse(token, graceMs);
    const user = await this.prisma.user.findUnique({
      where: { shareToken },
      select: {
        id: true,
        nickname: true,
        name: true,
        email: true,
        image: true,
        avatarColor: true,
        bio: true,
      },
    });
    if (!user) {
      throw new NotFoundException(
        'Ce lien de profil n’existe pas ou a été réinitialisé.',
      );
    }
    return user;
  }

  private async relation(viewerId: string, ownerId: string): Promise<Relation> {
    if (viewerId === ownerId) return 'self';
    const f = await this.prisma.friendship.findFirst({
      where: {
        OR: [
          { requesterId: viewerId, addresseeId: ownerId },
          { requesterId: ownerId, addresseeId: viewerId },
        ],
      },
      select: { status: true, requesterId: true },
    });
    if (!f) return 'none';
    if (f.status === 'ACCEPTED') return 'friend';
    if (f.status === 'BLOCKED') {
      // Bloqué par le propriétaire du profil : on fait comme si le lien n'existait pas
      if (f.requesterId === ownerId) {
        throw new NotFoundException('Lien invalide');
      }
      return 'blocked';
    }
    return f.requesterId === viewerId ? 'pending_sent' : 'pending_received';
  }

  async resolve(token: string, viewerId?: string): Promise<SharedProfile> {
    const owner = await this.findOwner(token);
    const profile: SharedProfile = {
      nickname: displayName(owner),
      image: owner.image,
      avatarColor: owner.avatarColor,
      bio: owner.bio,
    };
    if (!viewerId) return profile;
    return {
      ...profile,
      id: owner.id,
      relation: await this.relation(viewerId, owner.id),
    };
  }

  /** Demande d'ami depuis un lien ou un QR code (un peu de marge après expiration). */
  async addFriend(token: string, viewerId: string) {
    const owner = await this.findOwner(token, ADD_GRACE_MS);
    if (owner.id === viewerId) {
      throw new ForbiddenException('C’est ton propre profil');
    }
    await this.relation(viewerId, owner.id); // 404 si on a été bloqué
    const result = await this.friends.sendFriendRequest(viewerId, owner.id);
    return { ownerId: owner.id, status: result.status };
  }

  /** Envoie sa carte de contact dans une ou plusieurs discussions. */
  /**
   * Envoie une carte de contact : la sienne, ou celle d'un ami (`subjectId`)
   * pour le présenter à d'autres personnes, comme « Partager le contact ».
   */
  async sendCard(
    userId: string,
    conversationIds: string[],
    subjectId: string = userId,
  ) {
    if (subjectId !== userId)
      await this.friends.ensureAreFriends(userId, subjectId);
    const token = await this.ensureLinkToken(subjectId);
    const me = await this.prisma.user.findUniqueOrThrow({
      where: { id: subjectId },
      select: {
        nickname: true,
        name: true,
        email: true,
        image: true,
        avatarColor: true,
        bio: true,
      },
    });
    const meta = {
      userId: subjectId,
      nickname: displayName(me),
      image: me.image,
      avatarColor: me.avatarColor,
      bio: me.bio,
      token,
    };
    const sent: Awaited<
      ReturnType<MessagesService['createProfileCardMessage']>
    >[] = [];
    for (const id of Array.from(new Set(conversationIds))) {
      sent.push(await this.messages.createProfileCardMessage(userId, id, meta));
    }
    return sent;
  }
}
