import type { IncomingMessage } from 'http';
import { allowedWebOrigins, isTrustedOrigin } from '../common/request-origin';
import { SocketRateLimiter } from '../common/socket-rate-limit';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayInit,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { PrismaService } from '../prisma/prisma.service';
import { MessagesService, canSeeMessage } from '../messages/messages.service';
import {
  ForbiddenException,
  HttpException,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Server, Socket } from 'socket.io';
import { auth } from '../auth/better-auth.instance';
import { sessionEvents } from '../auth/session-events';
import { getLiveKitConfig, removeFromVoiceRoom } from '../voice/livekit';
import { PushService } from '../push/push.service';

/** Notification affichée dans la cloche (et en push si l'utilisateur est hors ligne). */
export interface AppNotificationPayload {
  type: string;
  title: string;
  body: string;
  href: string;
  image?: string | null;
  [extra: string]: unknown;
}

interface AuthedSocket extends Socket {
  user?: { id: string; email: string };
  /** Session better-auth du socket : fermé quand elle prend fin */
  sessionId?: string;
}

interface SocketData {
  user?: { id: string; email: string };
  /** Salon vocal où se trouve ce socket (affichage « qui est en vocal ») */
  voice?: { channelId: string; communityId: string };
  /** Appel de groupe auquel participe ce socket */
  groupCall?: GroupCallData;
}

interface GroupCallData {
  conversationId: string;
  callType: 'audio' | 'video';
  userId: string;
  name: string;
  image: string | null;
}

/** Utilisateur d'un socket, y compris ceux renvoyés par fetchSockets(). */
function socketUserId(s: { data: unknown }): string | undefined {
  return (s.data as SocketData | undefined)?.user?.id;
}

@WebSocketGateway({
  cors: {
    origin: allowedWebOrigins(),
    credentials: true,
  },
  // Le CORS ne protège que le long polling : la connexion WebSocket directe
  // d'une page d'un autre site est refusée ici, sur son en-tête Origin.
  allowRequest: (
    req: IncomingMessage,
    callback: (err: string | null, success: boolean) => void,
  ) => {
    callback(null, isTrustedOrigin(req.headers.origin, req.headers.host));
  },
  // Un évènement ne dépasse pas 1 Mo (pièces jointes envoyées par /upload)
  maxHttpBufferSize: 1e6,
})
export class ChatGateway
  implements
    OnGatewayInit,
    OnGatewayConnection,
    OnGatewayDisconnect,
    OnModuleInit,
    OnModuleDestroy
{
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(ChatGateway.name);
  private jobsTimer: ReturnType<typeof setInterval> | null = null;
  private jobsRunning = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly messagesService: MessagesService,
    private readonly push: PushService,
  ) {}

  /**
   * Notifie des utilisateurs : dans l'app (cloche) s'ils sont connectés, sinon
   * par notification push sur leurs navigateurs abonnés.
   * `except` : salle dont les sockets n'ont pas besoin de la notification
   * (ex. la conversation déjà ouverte).
   */
  async notify(
    userIds: string[],
    payload: AppNotificationPayload,
    options: { except?: string; tag?: string } = {},
  ) {
    if (!userIds.length) return;
    const full = { ...payload, timestamp: new Date().toISOString() };
    const rooms = userIds.map((id) => `user:${id}`);
    (options.except
      ? this.server.to(rooms).except(options.except)
      : this.server.to(rooms)
    ).emit('notification', full);

    const online = await this.onlineAmong(userIds).catch(
      () => new Set(userIds),
    );
    const offline = userIds.filter((id) => !online.has(id));
    if (offline.length) {
      void this.push
        .sendToUsers(offline, {
          title: payload.title,
          body: payload.body,
          href: payload.href,
          image: payload.image,
          tag: options.tag,
        })
        .catch(() => {});
    }
  }

  /**
   * Qui est dans un salon vocal : déduit des sockets de la salle voice:<id>,
   * donc valable sur toutes les instances du backend (adaptateur Redis).
   * L'audio lui-même passe par LiveKit.
   */
  private async voiceUsers(channelId: string): Promise<string[]> {
    const sockets = await this.server.in(`voice:${channelId}`).fetchSockets();
    return Array.from(
      new Set(
        sockets.map((s) => socketUserId(s)).filter((id): id is string => !!id),
      ),
    );
  }

  /** L'état vocal n'est diffusé qu'aux membres de la communauté (room community:<id>). */
  private async broadcastVoiceState(channelId: string, communityId: string) {
    const users = await this.voiceUsers(channelId);
    this.server
      .to(`community:${communityId}`)
      .emit('voice_state', { channelId, users });
  }

  private async ensureCommunityMember(communityId: string, userId: string) {
    const member = await this.prisma.communityMember.count({
      where: { communityId, userId },
    });
    if (!member) throw new ForbiddenException('Not a community member');
  }

  /**
   * Émet un évènement lié à un message à sa seule audience : toute la salle
   * pour un message normal, l'auteur et les destinataires pour un chuchotement.
   */
  async emitToMessageAudience(
    message: {
      conversationId: string;
      isWhisper: boolean;
      senderId: string;
      whisperTo: string[];
    },
    event: string,
    payload: any,
  ) {
    if (!message.isWhisper) {
      this.server.to(message.conversationId).emit(event, payload);
      return;
    }
    const sockets = await this.server.in(message.conversationId).fetchSockets();
    for (const s of sockets) {
      const userId = socketUserId(s);
      if (userId && canSeeMessage(message, userId)) s.emit(event, payload);
    }
  }

  /** Un membre retiré d'une conversation ne doit plus recevoir ses évènements. */
  evictFromConversation(userId: string, conversationId: string) {
    this.server.in(`user:${userId}`).socketsLeave(conversationId);
    // …ni rester dans son appel de groupe
    this.server
      .in(`user:${userId}`)
      .socketsLeave(this.groupCallRoom(conversationId));
    this.server
      .to(`user:${userId}`)
      .emit('group_call_removed', { conversationId });
  }

  /** Conversation supprimée : plus personne ne reste dans sa salle. */
  closeConversationRoom(conversationId: string) {
    this.server.in(conversationId).socketsLeave(conversationId);
  }

  /** Exclusion, bannissement ou départ d'une communauté : coupe tout le temps réel associé. */
  async evictFromCommunity(userId: string, communityId: string) {
    const channels = await this.prisma.channel.findMany({
      where: { communityId, conversationId: { not: null } },
      select: { conversationId: true },
    });
    const rooms = [
      `community:${communityId}`,
      ...channels.map((c) => c.conversationId!),
    ];
    const voiceChannels = await this.prisma.channel.findMany({
      where: { communityId, type: 'VOICE' },
      select: { id: true },
    });
    this.server
      .in(`user:${userId}`)
      .socketsLeave([...rooms, ...voiceChannels.map((c) => `voice:${c.id}`)]);
    const config = getLiveKitConfig();
    for (const { id } of voiceChannels) {
      void this.broadcastVoiceState(id, communityId);
      // Coupe aussi l'audio en cours (sinon il resterait connecté à LiveKit)
      if (config) {
        removeFromVoiceRoom(config, id, userId).catch(() => {
          /* pas dans ce salon */
        });
      }
    }
  }

  /**
   * Utilisateurs autorisés à voir la présence de `userId` : amis, membres de ses
   * conversations et de ses communautés, hors blocages.
   */
  private async presenceAudience(userId: string): Promise<string[]> {
    const [friendships, participants, members] = await Promise.all([
      this.prisma.friendship.findMany({
        where: { OR: [{ requesterId: userId }, { addresseeId: userId }] },
        select: { requesterId: true, addresseeId: true, status: true },
      }),
      this.prisma.conversationParticipant.findMany({
        where: { conversation: { participants: { some: { userId } } } },
        select: { userId: true },
      }),
      this.prisma.communityMember.findMany({
        where: { community: { members: { some: { userId } } } },
        select: { userId: true },
      }),
    ]);
    const other = (f: { requesterId: string; addresseeId: string }) =>
      f.requesterId === userId ? f.addresseeId : f.requesterId;
    const blocked = new Set(
      friendships.filter((f) => f.status === 'BLOCKED').map(other),
    );
    const ids = new Set<string>([
      ...friendships.filter((f) => f.status === 'ACCEPTED').map(other),
      ...participants.map((p) => p.userId),
      ...members.map((m) => m.userId),
    ]);
    ids.delete(userId);
    return Array.from(ids).filter((id) => !blocked.has(id));
  }

  /**
   * Présence calculée à partir des sockets réellement connectés (salle
   * user:<id>) : avec l'adaptateur Redis, la réponse couvre toutes les
   * instances du backend, pas seulement celle-ci.
   */
  private async onlineAmong(userIds: string[]): Promise<Set<string>> {
    if (!userIds.length) return new Set();
    const sockets = await this.server
      .in(userIds.map((id) => `user:${id}`))
      .fetchSockets();
    return new Set(
      sockets.map((s) => socketUserId(s)).filter((id): id is string => !!id),
    );
  }

  private async isUserOnline(userId: string) {
    const sockets = await this.server.in(`user:${userId}`).fetchSockets();
    return sockets.length > 0;
  }

  /**
   * Authentification et limite d'évènements dans un middleware Socket.IO : le
   * client ne reçoit « connect » qu'une fois sa session vérifiée, et aucun
   * évènement ne peut passer avant (ni être traité sans utilisateur connu).
   */
  afterInit(server: Server) {
    // Déconnexion ou révocation : les sockets de la session sont fermés (sur
    // toutes les instances grâce à l'adaptateur Redis)
    sessionEvents.on('ended', (sessionId: string) => {
      server.in(`session:${sessionId}`).disconnectSockets(true);
    });
    server.use((socket, next) => {
      const client = socket as AuthedSocket;
      auth.api
        .getSession({
          headers: new Headers({
            cookie: client.handshake.headers.cookie || '',
          }),
        })
        .then((session) => {
          if (!session?.user) return next(new Error('unauthorized'));
          client.user = { id: session.user.id, email: session.user.email };
          client.sessionId = session.session.id;
          this.limitEvents(client);
          next();
        })
        .catch(() => next(new Error('unauthorized')));
    });
  }

  /** Au-delà de la limite, l'évènement est ignoré (et son accusé reçoit l'erreur). */
  private limitEvents(client: AuthedSocket) {
    const limiter = new SocketRateLimiter();
    let lastWarn = 0;
    client.use((packet, next) => {
      const [event] = packet;
      if (limiter.allow(String(event))) return next();
      const ack: unknown = packet[packet.length - 1];
      if (typeof ack === 'function')
        (ack as (r: unknown) => void)({
          status: 'error',
          ok: false,
          error: 'rate_limited',
          message: 'Trop de messages d’un coup, patiente quelques secondes.',
        });
      if (Date.now() - lastWarn > 60_000) {
        lastWarn = Date.now();
        this.logger.warn(`Rate limit socket: ${client.user?.id} (${event})`);
      }
    });
  }

  async handleConnection(client: AuthedSocket) {
    try {
      // Session déjà vérifiée par le middleware (afterInit)
      if (!client.user) {
        client.disconnect();
        return;
      }
      const session = { user: client.user };
      // Aussi dans socket.data : seule propriété garantie sur les sockets de fetchSockets()
      (client.data as SocketData).user = client.user;
      // Déjà connecté ailleurs (autre onglet, autre appareil) ?
      const wasOnline = await this.isUserOnline(session.user.id);
      // Salle personnelle pour les notifications ciblées
      await client.join(`user:${session.user.id}`);
      if (client.sessionId) await client.join(`session:${client.sessionId}`);
      // Présence partagée uniquement avec les contacts (amis, conversations,
      // communautés communes), pas avec tous les comptes connectés.
      const audience = await this.presenceAudience(session.user.id);
      if (!wasOnline && audience.length) {
        this.server
          .to(audience.map((id) => `user:${id}`))
          .emit('user_online', { userId: session.user.id });
      }
      const online = await this.onlineAmong(audience);
      client.emit('online_users', {
        userIds: audience.filter((id) => online.has(id)),
      });
      // Plancher de « vu à… » dès la connexion : si le serveur meurt brutalement
      // (pas de handleDisconnect), le dernier passage reste au moins daté d'ici.
      this.prisma.user
        .update({
          where: { id: session.user.id },
          data: { lastSeenAt: new Date() },
        })
        .catch(() => {});
      this.logger.log(`Connected: ${session.user.id}`);
    } catch {
      client.disconnect();
    }
  }

  async handleDisconnect(client: AuthedSocket) {
    if (!client.user) return;
    // Le socket a déjà quitté la salle voice:<id> : on annonce le nouvel état
    const voice = (client.data as SocketData).voice;
    if (voice) {
      void this.broadcastVoiceState(voice.channelId, voice.communityId).catch(
        () => {},
      );
    }
    // Appel de groupe : les autres participants ferment leur connexion avec lui
    const groupCall = (client.data as SocketData).groupCall;
    if (groupCall) {
      this.server
        .to(this.groupCallRoom(groupCall.conversationId))
        .emit('group_call_peer_left', {
          conversationId: groupCall.conversationId,
          socketId: client.id,
        });
      void this.broadcastGroupCallState(groupCall.conversationId).catch(
        () => {},
      );
    }
    const userId = client.user.id;
    // Le socket a déjà quitté ses salles : il reste les autres onglets/appareils
    if (!(await this.isUserOnline(userId).catch(() => false))) {
      const lastSeenAt = new Date();
      // Persistance « vu à… » (fire-and-forget : la déconnexion ne doit pas bloquer)
      this.prisma.user
        .update({ where: { id: userId }, data: { lastSeenAt } })
        .catch(() => {});
      const audience = await this.presenceAudience(userId).catch(() => []);
      // Reconnecté entre-temps (rechargement de page) : ne pas l'annoncer hors ligne
      if (
        audience.length &&
        !(await this.isUserOnline(userId).catch(() => false))
      ) {
        this.server
          .to(audience.map((id) => `user:${id}`))
          .emit('user_offline', {
            userId,
            lastSeenAt: lastSeenAt.toISOString(),
          });
      }
    }
  }

  async emitSystemMessage(
    conversationId: string,
    senderId: string,
    content: string,
  ) {
    const msg = await this.messagesService.createSystemMessage(
      senderId,
      conversationId,
      content,
    );
    this.server.to(conversationId).emit('new_message', msg);
    return msg;
  }

  @SubscribeMessage('join_conversation')
  async handleJoinConversation(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() data: { conversationId: string },
  ) {
    if (!client.user) throw new UnauthorizedException();
    const conv = await this.prisma.conversation.findUnique({
      where: { id: data.conversationId },
      select: { type: true, communityId: true },
    });
    if (conv?.type === 'CHANNEL' && conv.communityId) {
      const member = await this.prisma.communityMember.count({
        where: { communityId: conv.communityId, userId: client.user.id },
      });
      if (!member) throw new ForbiddenException('Not a community member');
    } else {
      const isParticipant = await this.prisma.conversationParticipant.count({
        where: { userId: client.user.id, conversationId: data.conversationId },
      });
      if (!isParticipant) throw new ForbiddenException('Not a participant');
    }
    await client.join(data.conversationId);
    return { status: 'joined', conversationId: data.conversationId };
  }

  @SubscribeMessage('typing_start')
  handleTypingStart(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() data: { conversationId: string },
  ) {
    if (!client.user || !client.rooms.has(data?.conversationId)) return;
    client.to(data.conversationId).emit('user_typing', {
      userId: client.user.id,
      conversationId: data.conversationId,
    });
  }

  @SubscribeMessage('typing_stop')
  handleTypingStop(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() data: { conversationId: string },
  ) {
    if (!client.user || !client.rooms.has(data?.conversationId)) return;
    client.to(data.conversationId).emit('user_stopped_typing', {
      userId: client.user.id,
      conversationId: data.conversationId,
    });
  }

  @SubscribeMessage('send_message')
  async handleSendMessage(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody()
    data: {
      conversationId: string;
      content?: string;
      fileUrl?: string;
      fileName?: string;
      fileType?: string;
      whisperTo?: string[];
      replyToId?: string;
      /** Clé tirée par l'appli pour ce message, réutilisée à chaque nouvel essai */
      clientId?: string;
    },
  ) {
    const clientId =
      typeof data?.clientId === 'string' &&
      data.clientId.length > 0 &&
      data.clientId.length <= 64
        ? data.clientId
        : undefined;

    // Validation (longueur, pièce jointe, destinataires) faite dans le service
    let message: Awaited<ReturnType<MessagesService['createMessage']>>;
    try {
      if (!client.user) throw new UnauthorizedException();
      // Nouvel essai d'un envoi déjà enregistré (réponse arrivée trop tard) :
      // on renvoie le même message, sans le recréer ni le rediffuser.
      if (clientId) {
        const already = await this.messagesService.findByClientId(
          client.user.id,
          clientId,
        );
        if (already) return already;
      }

      const file = data.fileUrl
        ? {
            fileUrl: data.fileUrl,
            fileName: data.fileName || 'fichier',
            fileType: data.fileType || 'application/octet-stream',
          }
        : undefined;

      message = await this.messagesService.createMessage(
        client.user.id,
        data.conversationId,
        data.content ?? '',
        file,
        data.whisperTo,
        data.replyToId,
        clientId,
      );
    } catch (e) {
      // Deux essais simultanés de la même clé : le second renvoie le premier
      if (
        clientId &&
        client.user &&
        e instanceof Prisma.PrismaClientKnownRequestError &&
        e.code === 'P2002'
      ) {
        const already = await this.messagesService.findByClientId(
          client.user.id,
          clientId,
        );
        if (already) return already;
      }
      // Refus (trop long, sourdine, salon d'annonces, blocage…) renvoyé dans
      // l'accusé : l'appli affiche la raison et garde le texte. Une exception
      // levée ici ne produisait aucune réponse, et le message disparaissait.
      // `send_error` reste émis pour les pages du site déjà ouvertes (ancienne version).
      const message =
        e instanceof HttpException ? e.message : 'Message non envoyé, réessaie';
      if (!(e instanceof HttpException)) {
        this.logger.error(
          `send_message : ${e instanceof Error ? e.message : String(e)}`,
        );
      }
      client.emit('send_error', {
        conversationId: data?.conversationId,
        message,
      });
      return { status: 'error', message };
    }

    // Le message est enregistré : l'accusé doit le confirmer même si la
    // diffusion ou la notification échoue (sinon l'appli croit à un échec et
    // un nouvel essai crée un doublon).
    try {
      await this.emitToMessageAudience(message, 'new_message', message);
      await this.notifyNewMessage(message, client.user);
    } catch (e) {
      this.logger.error(
        `send_message (diffusion) : ${e instanceof Error ? e.message : String(e)}`,
      );
    }

    return message;
  }

  // ── Tâches de fond : messages éphémères et messages programmés ────────────

  onModuleInit() {
    // Toutes les 20 s : assez précis pour des messages programmés à la minute
    if (process.env.NODE_ENV === 'test') return;
    this.jobsTimer = setInterval(() => void this.runJobs(), 20_000);
  }

  onModuleDestroy() {
    if (this.jobsTimer) clearInterval(this.jobsTimer);
  }

  async runJobs() {
    if (this.jobsRunning) return;
    this.jobsRunning = true;
    try {
      await this.purgeExpiredMessages();
      await this.sendDueScheduledMessages();
    } catch (e) {
      this.logger.error(
        `Tâches de fond : ${e instanceof Error ? e.message : String(e)}`,
      );
    } finally {
      this.jobsRunning = false;
    }
  }

  private async purgeExpiredMessages() {
    const byConv = await this.messagesService.purgeExpired();
    for (const [conversationId, messageIds] of byConv) {
      this.server
        .to(conversationId)
        .emit('messages_expired', { conversationId, messageIds });
    }
  }

  private async sendDueScheduledMessages() {
    const due = await this.messagesService.takeDueScheduled();
    for (const d of due) {
      try {
        const message = await this.messagesService.createMessage(
          d.senderId,
          d.conversationId,
          d.content,
          undefined,
          undefined,
          d.replyToId ?? undefined,
        );
        await this.emitToMessageAudience(message, 'new_message', message);
        this.server.to(`user:${d.senderId}`).emit('scheduled_sent', {
          id: d.id,
          conversationId: d.conversationId,
        });
        await this.notifyNewMessage(message, { id: d.senderId });
      } catch (e) {
        // Plus membre, bloqué, message cité effacé… : l'envoi est abandonné
        this.logger.warn(
          `Message programmé ${d.id} non envoyé : ${e instanceof Error ? e.message : String(e)}`,
        );
        this.server.to(`user:${d.senderId}`).emit('scheduled_failed', {
          id: d.id,
          conversationId: d.conversationId,
        });
      }
    }
  }

  /** Changement d'un réglage commun de la discussion (messages éphémères…). */
  emitConversationUpdate(
    conversationId: string,
    patch: Record<string, unknown>,
  ) {
    this.server
      .to(conversationId)
      .emit('conversation_updated', { conversationId, ...patch });
  }

  // ── Sondages ──────────────────────────────────────────────────────────────

  @SubscribeMessage('send_poll')
  async handleSendPoll(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody()
    data: {
      conversationId: string;
      question?: string;
      options?: string[];
      multiple?: boolean;
    },
  ) {
    if (!client.user) throw new UnauthorizedException();
    let message: Awaited<ReturnType<MessagesService['createPoll']>>;
    try {
      message = await this.messagesService.createPoll(
        client.user.id,
        data?.conversationId,
        data ?? {},
      );
    } catch (e) {
      return {
        status: 'error',
        message: e instanceof Error ? e.message : 'Sondage impossible',
      };
    }
    await this.emitToMessageAudience(message, 'new_message', message);
    await this.notifyNewMessage(message, client.user);
    return { status: 'ok', message };
  }

  @SubscribeMessage('vote_poll')
  async handleVotePoll(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() data: { messageId: string; optionIds: string[] },
  ) {
    if (!client.user) throw new UnauthorizedException();
    const { message, votes } = await this.messagesService.votePoll(
      data?.messageId,
      client.user.id,
      data?.optionIds,
    );
    const payload = {
      conversationId: message.conversationId,
      messageId: message.id,
      votes,
    };
    await this.emitToMessageAudience(message, 'poll_updated', payload);
    return payload;
  }

  /** Notification (in-app et push) d'un nouveau message aux participants absents. */
  private async notifyNewMessage(
    message: Awaited<ReturnType<MessagesService['createMessage']>>,
    sender: { id: string; email?: string | null },
  ) {
    // Notification push aux participants absents de la salle
    const senderName =
      message.sender?.nickname || sender.email?.split('@')[0] || "Quelqu'un";
    const preview =
      message.type === 'POLL'
        ? `Sondage : ${message.content.substring(0, 70)}`
        : message.content
          ? message.content.substring(0, 80)
          : message.fileType?.startsWith('audio/')
            ? 'Message vocal'
            : message.fileType?.startsWith('image/')
              ? 'Photo'
              : 'Fichier';
    // Destinataires : participants (salons exclus : trop de membres), filtrés
    // sur l'audience du chuchotement. Une seule émission, sans fetchSockets :
    // `except` écarte les sockets qui ont déjà la conversation ouverte.
    const participants = await this.prisma.conversationParticipant.findMany({
      where: { conversationId: message.conversationId },
      select: { userId: true },
    });
    // Discussions en sourdine : pas de notification (le compteur reste)
    const muted = new Set(
      (
        await this.prisma.conversationSetting.findMany({
          where: {
            conversationId: message.conversationId,
            mutedUntil: { gt: new Date() },
          },
          select: { userId: true },
        })
      ).map((m) => m.userId),
    );
    const recipients = participants
      .map((p) => p.userId)
      .filter((id) => !muted.has(id))
      .filter(
        (id) =>
          id !== sender.id &&
          (!message.isWhisper || message.whisperTo.includes(id)),
      );
    await this.notify(
      recipients,
      {
        type: 'message',
        title: senderName,
        body: preview,
        href: `/chat?conversationId=${message.conversationId}`,
        conversationId: message.conversationId,
        image: message.sender?.image,
      },
      { except: message.conversationId, tag: message.conversationId },
    );
  }

  @SubscribeMessage('forward_message')
  async handleForwardMessage(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() data: { messageId: string; conversationIds: string[] },
  ) {
    if (!client.user) throw new UnauthorizedException();
    // Erreur renvoyée dans l'accusé : le client affiche la raison du refus
    let created: Awaited<ReturnType<MessagesService['forwardMessage']>>;
    try {
      created = await this.messagesService.forwardMessage(
        client.user.id,
        data?.messageId,
        data?.conversationIds,
      );
    } catch (e) {
      return {
        status: 'error',
        message: e instanceof Error ? e.message : 'Transfert impossible',
      };
    }
    for (const message of created) {
      await this.emitToMessageAudience(message, 'new_message', message);
      await this.notifyNewMessage(message, client.user);
    }
    return { status: 'ok', count: created.length };
  }

  @SubscribeMessage('edit_message')
  async handleEditMessage(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() data: { messageId: string; content: string },
  ) {
    if (!client.user) throw new UnauthorizedException();
    const updated = await this.messagesService.editMessage(
      data.messageId,
      client.user.id,
      data.content,
    );
    await this.emitToMessageAudience(updated, 'message_edited', updated);
    return updated;
  }

  @SubscribeMessage('delete_message')
  async handleDeleteMessage(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() data: { messageId: string },
  ) {
    if (!client.user) throw new UnauthorizedException();
    const updated = await this.messagesService.deleteMessage(
      data.messageId,
      client.user.id,
    );
    await this.emitToMessageAudience(updated, 'message_deleted', {
      messageId: updated.id,
      conversationId: updated.conversationId,
    });
    return updated;
  }

  @SubscribeMessage('add_reaction')
  async handleAddReaction(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() data: { messageId: string; emoji: string },
  ) {
    if (!client.user) throw new UnauthorizedException();
    const { message, ...result } = await this.messagesService.toggleReaction(
      data.messageId,
      client.user.id,
      data.emoji,
    );
    await this.emitToMessageAudience(message, 'reaction_updated', result);
    return result;
  }

  @SubscribeMessage('mark_read')
  async handleMarkRead(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() data: { conversationId: string },
  ) {
    if (!client.user) return;
    const { count } = await this.messagesService.markAsRead(
      data.conversationId,
      client.user.id,
    );
    if (count === 0) return;
    client.to(data.conversationId).emit('messages_read', {
      conversationId: data.conversationId,
      userId: client.user.id,
      readAt: new Date().toISOString(),
    });
  }

  /** Statut « distribué » : le client signale que les messages sont arrivés chez lui. */
  @SubscribeMessage('mark_delivered')
  async handleMarkDelivered(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() data: { conversationId: string },
  ) {
    if (!client.user) return;
    const { count } = await this.messagesService.markAsDelivered(
      data.conversationId,
      client.user.id,
    );
    // N'émettre que s'il y a réellement des nouveaux reçus (évite le bruit)
    if (count > 0) {
      client.to(data.conversationId).emit('messages_delivered', {
        conversationId: data.conversationId,
        userId: client.user.id,
        deliveredAt: new Date().toISOString(),
      });
    }
  }

  // ── WebRTC Signaling ──────────────────────────────────────────────────────────

  /**
   * User IDs des autres participants d'une conversation (pour le routage des appels).
   * Vide si l'émetteur n'en fait pas partie, ou si c'est un DM bloqué.
   */
  private async otherParticipantIds(
    conversationId: string,
    excludeUserId: string,
  ): Promise<string[]> {
    if (typeof conversationId !== 'string') return [];
    const conv = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
      include: { participants: { select: { userId: true } } },
    });
    if (!conv || conv.type === 'CHANNEL') return [];
    const ids = conv.participants.map((p) => p.userId);
    if (!ids.includes(excludeUserId)) return [];
    const others = ids.filter((id) => id !== excludeUserId);
    if (conv.type === 'DM' && others.length) {
      const blocked = await this.prisma.friendship.count({
        where: {
          status: 'BLOCKED',
          OR: [
            { requesterId: excludeUserId, addresseeId: others[0] },
            { requesterId: others[0], addresseeId: excludeUserId },
          ],
        },
      });
      if (blocked) return [];
    }
    return others;
  }

  /** Relaye un évènement d'appel à la salle personnelle de chaque autre participant. */
  private async relayCall(
    conversationId: string,
    excludeUserId: string,
    event: string,
    payload: unknown,
  ) {
    const targets = await this.otherParticipantIds(
      conversationId,
      excludeUserId,
    );
    for (const userId of targets) {
      this.server.to(`user:${userId}`).emit(event, payload);
    }
  }

  @SubscribeMessage('call_offer')
  async handleCallOffer(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody()
    data: {
      conversationId: string;
      offer: unknown;
      callType: 'audio' | 'video';
    },
  ) {
    if (!client.user) return;
    const targets = await this.otherParticipantIds(
      data.conversationId,
      client.user.id,
    );
    if (!targets.length) return;

    const caller = await this.prisma.user.findUnique({
      where: { id: client.user.id },
      select: { nickname: true, email: true, image: true },
    });
    const callerName =
      caller?.nickname || caller?.email?.split('@')[0] || 'Appel';

    // Sonne globalement via la salle personnelle de chaque destinataire (façon WhatsApp).
    await this.relayCall(data.conversationId, client.user.id, 'call_incoming', {
      from: client.user.id,
      offer: data.offer,
      callType: data.callType,
      conversationId: data.conversationId,
      callerName,
      callerImage: caller?.image || null,
    });
  }

  @SubscribeMessage('call_answer')
  async handleCallAnswer(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() data: { conversationId: string; answer: unknown },
  ) {
    if (!client.user) return;
    await this.relayCall(data.conversationId, client.user.id, 'call_answered', {
      from: client.user.id,
      answer: data.answer,
    });
  }

  @SubscribeMessage('call_ice_candidate')
  async handleIceCandidate(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() data: { conversationId: string; candidate: unknown },
  ) {
    if (!client.user) return;
    await this.relayCall(
      data.conversationId,
      client.user.id,
      'call_ice_candidate',
      {
        from: client.user.id,
        candidate: data.candidate,
      },
    );
  }

  /** Renégociation en cours d'appel (reconnexion après coupure réseau — ICE restart). */
  @SubscribeMessage('call_renegotiate')
  async handleCallRenegotiate(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() data: { conversationId: string; offer: unknown },
  ) {
    if (!client.user) return;
    await this.relayCall(
      data.conversationId,
      client.user.id,
      'call_renegotiate',
      {
        from: client.user.id,
        offer: data.offer,
      },
    );
  }

  @SubscribeMessage('call_end')
  async handleCallEnd(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() data: { conversationId: string },
  ) {
    if (!client.user) return;
    await this.relayCall(data.conversationId, client.user.id, 'call_ended', {
      from: client.user.id,
    });
  }

  @SubscribeMessage('call_reject')
  async handleCallReject(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() data: { conversationId: string },
  ) {
    if (!client.user) return;
    await this.relayCall(data.conversationId, client.user.id, 'call_rejected', {
      from: client.user.id,
    });
  }

  // ── Appels de groupe ────────────────────────────────────────────────────────
  // Maillage WebRTC : chaque participant a une connexion directe avec chacun des
  // autres (pas de serveur média), d'où la limite de GROUP_CALL_MAX personnes.
  // L'état vit dans les salles Socket.IO `gcall:<conversationId>` et les données
  // des sockets : il reste juste avec plusieurs instances (adaptateur Redis).
  // Le signaling est adressé à un socket précis (un appareil par personne).

  private static readonly GROUP_CALL_MAX = 8;

  private groupCallRoom(conversationId: string) {
    return `gcall:${conversationId}`;
  }

  /** Participants d'une conversation de groupe, si `userId` en fait partie. */
  private async groupMemberIds(
    conversationId: string,
    userId: string,
  ): Promise<string[] | null> {
    if (typeof conversationId !== 'string') return null;
    const conv = await this.prisma.conversation.findUnique({
      where: { id: conversationId },
      select: { type: true, participants: { select: { userId: true } } },
    });
    if (!conv || conv.type !== 'GROUP') return null;
    const ids = conv.participants.map((p) => p.userId);
    return ids.includes(userId) ? ids : null;
  }

  private async groupCallSockets(conversationId: string) {
    const sockets = await this.server
      .in(this.groupCallRoom(conversationId))
      .fetchSockets();
    return sockets
      .map((s) => ({ id: s.id, call: (s.data as SocketData).groupCall }))
      .filter(
        (s): s is { id: string; call: GroupCallData } =>
          !!s.call && s.call.conversationId === conversationId,
      );
  }

  private groupCallPeer(s: { id: string; call: GroupCallData }) {
    return {
      socketId: s.id,
      userId: s.call.userId,
      name: s.call.name,
      image: s.call.image,
    };
  }

  /** Annonce à tout le groupe qui est dans l'appel (bouton « Rejoindre », fin de sonnerie). */
  private async broadcastGroupCallState(conversationId: string) {
    const [sockets, conv] = await Promise.all([
      this.groupCallSockets(conversationId),
      this.prisma.conversation.findUnique({
        where: { id: conversationId },
        select: { participants: { select: { userId: true } } },
      }),
    ]);
    if (!conv) return;
    const payload = {
      conversationId,
      active: sockets.length > 0,
      callType: sockets[0]?.call.callType ?? null,
      participantIds: [...new Set(sockets.map((s) => s.call.userId))],
    };
    const rooms = conv.participants.map((p) => `user:${p.userId}`);
    if (rooms.length) this.server.to(rooms).emit('group_call_state', payload);
  }

  /** Entre dans l'appel ; renvoie les personnes déjà présentes (à qui envoyer une offre). */
  private async enterGroupCall(
    client: AuthedSocket,
    conversationId: string,
    callType: 'audio' | 'video',
    existing: { id: string; call: GroupCallData }[],
  ) {
    const userId = client.user!.id;
    // Même personne sur un autre appareil : l'ancien appareil sort de l'appel
    for (const s of existing.filter((e) => e.call.userId === userId)) {
      this.server.to(s.id).emit('group_call_moved', { conversationId });
      this.server.in(s.id).socketsLeave(this.groupCallRoom(conversationId));
      this.server
        .to(this.groupCallRoom(conversationId))
        .emit('group_call_peer_left', { conversationId, socketId: s.id });
    }
    const others = existing.filter((e) => e.call.userId !== userId);
    const profile = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { nickname: true, name: true, email: true, image: true },
    });
    const call: GroupCallData = {
      conversationId,
      callType,
      userId,
      name:
        profile?.nickname ||
        profile?.name ||
        profile?.email?.split('@')[0] ||
        'Membre',
      image: profile?.image ?? null,
    };
    // Un seul appel de groupe à la fois par socket
    const data = client.data as SocketData;
    if (data.groupCall && data.groupCall.conversationId !== conversationId) {
      await this.leaveGroupCall(client);
    }
    data.groupCall = call;
    if (others.length) {
      this.server
        .to(this.groupCallRoom(conversationId))
        .emit('group_call_peer_joined', {
          conversationId,
          peer: this.groupCallPeer({ id: client.id, call }),
        });
    }
    await client.join(this.groupCallRoom(conversationId));
    await this.broadcastGroupCallState(conversationId);
    return { call, peers: others.map((s) => this.groupCallPeer(s)) };
  }

  private async leaveGroupCall(client: AuthedSocket) {
    const data = client.data as SocketData;
    const call = data.groupCall;
    if (!call) return;
    data.groupCall = undefined;
    await client.leave(this.groupCallRoom(call.conversationId));
    this.server
      .to(this.groupCallRoom(call.conversationId))
      .emit('group_call_peer_left', {
        conversationId: call.conversationId,
        socketId: client.id,
      });
    await this.broadcastGroupCallState(call.conversationId);
  }

  /** Lance un appel de groupe (ou rejoint celui qui est déjà en cours). */
  @SubscribeMessage('group_call_start')
  async handleGroupCallStart(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody()
    data: { conversationId: string; callType: 'audio' | 'video' },
  ) {
    if (!client.user) return { ok: false, error: 'unauthorized' };
    const memberIds = await this.groupMemberIds(
      data?.conversationId,
      client.user.id,
    );
    if (!memberIds) return { ok: false, error: 'forbidden' };
    const existing = await this.groupCallSockets(data.conversationId);
    if (existing.length) {
      // Un appel est déjà en cours : on le rejoint, avec son type
      return this.handleGroupCallJoin(client, {
        conversationId: data.conversationId,
      });
    }
    const callType = data.callType === 'video' ? 'video' : 'audio';
    const { call } = await this.enterGroupCall(
      client,
      data.conversationId,
      callType,
      [],
    );
    const conv = await this.prisma.conversation.findUnique({
      where: { id: data.conversationId },
      select: { name: true, image: true },
    });
    const others = memberIds.filter((id) => id !== client.user!.id);
    if (others.length) {
      this.server
        .to(others.map((id) => `user:${id}`))
        .emit('group_call_incoming', {
          conversationId: data.conversationId,
          callType,
          callerId: client.user.id,
          callerName: call.name,
          callerImage: call.image,
          groupName: conv?.name || 'Groupe',
          groupImage: conv?.image || null,
        });
    }
    return { ok: true, callType, peers: [] };
  }

  @SubscribeMessage('group_call_join')
  async handleGroupCallJoin(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() data: { conversationId: string },
  ) {
    if (!client.user) return { ok: false, error: 'unauthorized' };
    if (!(await this.groupMemberIds(data?.conversationId, client.user.id)))
      return { ok: false, error: 'forbidden' };
    const existing = await this.groupCallSockets(data.conversationId);
    if (!existing.length) return { ok: false, error: 'ended' };
    const others = existing.filter((e) => e.call.userId !== client.user!.id);
    if (others.length >= ChatGateway.GROUP_CALL_MAX)
      return { ok: false, error: 'full' };
    const callType = existing[0].call.callType;
    const { peers } = await this.enterGroupCall(
      client,
      data.conversationId,
      callType,
      existing,
    );
    return { ok: true, callType, peers };
  }

  /** Offre, réponse ou candidat ICE pour un autre participant de l'appel. */
  @SubscribeMessage('group_call_signal')
  async handleGroupCallSignal(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody()
    data: { conversationId: string; to: string; signal: unknown },
  ) {
    const call = (client.data as SocketData).groupCall;
    if (!client.user || !call || call.conversationId !== data?.conversationId)
      return;
    if (typeof data.to !== 'string') return;
    const sockets = await this.groupCallSockets(data.conversationId);
    if (!sockets.some((s) => s.id === data.to)) return;
    this.server.to(data.to).emit('group_call_signal', {
      conversationId: data.conversationId,
      from: client.id,
      signal: data.signal,
    });
  }

  @SubscribeMessage('group_call_leave')
  async handleGroupCallLeave(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() data: { conversationId: string },
  ) {
    const call = (client.data as SocketData).groupCall;
    if (!client.user || !call || call.conversationId !== data?.conversationId)
      return;
    await this.leaveGroupCall(client);
  }

  /** État de l'appel de groupe d'une conversation (à l'ouverture de la discussion). */
  @SubscribeMessage('group_call_status')
  async handleGroupCallStatus(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() data: { conversationId: string },
  ) {
    if (!client.user) return null;
    if (!(await this.groupMemberIds(data?.conversationId, client.user.id)))
      return null;
    const sockets = await this.groupCallSockets(data.conversationId);
    return {
      conversationId: data.conversationId,
      active: sockets.length > 0,
      callType: sockets[0]?.call.callType ?? null,
      participantIds: [...new Set(sockets.map((s) => s.call.userId))],
    };
  }

  // ── Communautés : room de présence (état vocal, évènements de communauté) ──

  @SubscribeMessage('join_community')
  async handleJoinCommunity(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() data: { communityId: string },
  ) {
    if (!client.user) throw new UnauthorizedException();
    await this.ensureCommunityMember(data.communityId, client.user.id);
    await client.join(`community:${data.communityId}`);

    // État vocal actuel de la communauté (pour l'affichage initial de la sidebar)
    const voiceChannels = await this.prisma.channel.findMany({
      where: { communityId: data.communityId, type: 'VOICE' },
      select: { id: true },
    });
    const voiceStates: Record<string, string[]> = {};
    for (const { id } of voiceChannels) {
      const users = await this.voiceUsers(id);
      if (users.length) voiceStates[id] = users;
    }
    return { ok: true, voiceStates };
  }

  // ── Salons vocaux ───────────────────────────────────────────────────────────
  // L'audio passe par LiveKit (jeton : POST /voice/:channelId/token). Le socket
  // annonce seulement l'entrée et la sortie, pour la liste « en vocal ».

  @SubscribeMessage('voice_join')
  async handleVoiceJoin(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() data: { channelId: string },
  ) {
    if (!client.user) return;

    // Le salon doit exister, être vocal, et l'utilisateur membre de sa communauté
    const channel = await this.prisma.channel.findUnique({
      where: { id: data?.channelId },
      select: { communityId: true, type: true },
    });
    if (!channel || channel.type !== 'VOICE')
      throw new NotFoundException('Salon vocal introuvable');
    await this.ensureCommunityMember(channel.communityId, client.user.id);

    const socketData = client.data as SocketData;
    const previous = socketData.voice;
    if (previous && previous.channelId !== data.channelId) {
      await client.leave(`voice:${previous.channelId}`);
      void this.broadcastVoiceState(previous.channelId, previous.communityId);
    }
    await client.join(`voice:${data.channelId}`);
    socketData.voice = {
      channelId: data.channelId,
      communityId: channel.communityId,
    };
    await this.broadcastVoiceState(data.channelId, channel.communityId);
    return { ok: true };
  }

  @SubscribeMessage('voice_leave')
  async handleVoiceLeave(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() data: { channelId: string },
  ) {
    const socketData = client.data as SocketData;
    const voice = socketData.voice;
    if (!client.user || !voice || voice.channelId !== data?.channelId) return;
    await client.leave(`voice:${voice.channelId}`);
    socketData.voice = undefined;
    await this.broadcastVoiceState(voice.channelId, voice.communityId);
  }
}
