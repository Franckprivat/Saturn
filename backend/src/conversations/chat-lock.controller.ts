import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  ForbiddenException,
  Get,
  HttpCode,
  Post,
  Put,
  HttpException,
  HttpStatus,
  Req,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { getSessionUser } from '../auth/get-session-user';
import { PrismaService } from '../prisma/prisma.service';
import { hashLockCode, LockAttempts, verifyLockCode } from './chat-lock';

/** Partagé par toutes les requêtes : suit les erreurs de code par compte. */
const attempts = new LockAttempts();
import { ChatLockCodeDto, SetChatLockCodeDto } from './dto/chat-lock.dto';

/**
 * Code secret des discussions verrouillées. Les discussions verrouillées sont
 * rangées à part dans la liste et ne s'ouvrent qu'avec ce code (comme le
 * verrouillage par Face ID des messageries mobiles, mais aussi sur le site).
 */
@Controller('chat-lock')
export class ChatLockController {
  constructor(private readonly prisma: PrismaService) {}

  /** Vérifie le code en comptant les erreurs ; refuse tout essai pendant un blocage. */
  private checkCode(userId: string, code: string | undefined, hash: string) {
    const wait = attempts.retryIn(userId);
    if (wait > 0)
      throw new HttpException(
        `Trop d'essais. Réessaie dans ${Math.ceil(wait / 60_000)} min.`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    if (!verifyLockCode(code, hash)) {
      attempts.fail(userId);
      return false;
    }
    attempts.succeed(userId);
    return true;
  }

  private async currentHash(userId: string) {
    const u = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { chatLockHash: true },
    });
    return u?.chatLockHash ?? null;
  }

  @Get()
  async status(@Req() req: Request) {
    const user = await getSessionUser(req);
    const [hash, locked] = await Promise.all([
      this.currentHash(user.id),
      this.prisma.conversationSetting.count({
        where: { userId: user.id, lockedAt: { not: null } },
      }),
    ]);
    return { enabled: !!hash, lockedCount: locked };
  }

  /** Choisir le code, ou le changer (l'ancien est alors demandé). */
  @Put()
  @Throttle({ global: { ttl: 60_000, limit: 10 } })
  async setCode(@Req() req: Request, @Body() body: SetChatLockCodeDto) {
    const user = await getSessionUser(req);
    const hash = await this.currentHash(user.id);
    if (hash && !this.checkCode(user.id, body.currentCode, hash))
      throw new ForbiddenException('Code actuel incorrect');
    await this.prisma.user.update({
      where: { id: user.id },
      data: { chatLockHash: hashLockCode(body.code) },
    });
    return { enabled: true };
  }

  /** Vérifie le code pour ouvrir les discussions verrouillées. */
  @Post('verify')
  @HttpCode(200)
  @Throttle({ global: { ttl: 60_000, limit: 10 } })
  async verify(@Req() req: Request, @Body() { code }: ChatLockCodeDto) {
    const user = await getSessionUser(req);
    const hash = await this.currentHash(user.id);
    if (!hash) throw new BadRequestException('Aucun code secret défini');
    if (!this.checkCode(user.id, code, hash))
      throw new ForbiddenException('Code secret incorrect');
    return { ok: true };
  }

  /** Supprime le code : toutes les discussions verrouillées sont libérées. */
  @Delete()
  @Throttle({ global: { ttl: 60_000, limit: 10 } })
  async remove(@Req() req: Request, @Body() { code }: ChatLockCodeDto) {
    const user = await getSessionUser(req);
    const hash = await this.currentHash(user.id);
    if (!hash) return { enabled: false };
    if (!this.checkCode(user.id, code, hash))
      throw new ForbiddenException('Code secret incorrect');
    await this.prisma.$transaction([
      this.prisma.conversationSetting.updateMany({
        where: { userId: user.id, lockedAt: { not: null } },
        data: { lockedAt: null },
      }),
      this.prisma.user.update({
        where: { id: user.id },
        data: { chatLockHash: null },
      }),
    ]);
    return { enabled: false };
  }
}
