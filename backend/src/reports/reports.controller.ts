import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { getSessionUser } from '../auth/get-session-user';
import { ReportsService } from './reports.service';
import { CreateReportDto, ResolveReportDto } from './dto';

function statusParam(value?: string): 'OPEN' | 'CLOSED' {
  return value === 'closed' ? 'CLOSED' : 'OPEN';
}

/** Routes des signalements : signaler, et traitement par la modération (communauté ou plateforme). */
@Controller('reports')
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  /** Signaler un utilisateur, un groupe, une communauté ou un message. */
  @Post()
  @Throttle({ global: { ttl: 60_000, limit: 10 } })
  async create(@Req() req: Request, @Body() body: CreateReportDto) {
    const user = await getSessionUser(req);
    return this.reports.create(user.id, body);
  }

  /** Mes signalements et leur suivi. */
  @Get('mine')
  async mine(@Req() req: Request) {
    const user = await getSessionUser(req);
    return this.reports.mine(user.id);
  }

  /** L'utilisateur fait-il partie de la modération de la plateforme ? */
  @Get('access')
  async access(@Req() req: Request) {
    const user = await getSessionUser(req);
    return { platformAdmin: await this.reports.isPlatformAdmin(user.id) };
  }

  @Get('platform')
  async platform(@Req() req: Request, @Query('status') status?: string) {
    const user = await getSessionUser(req);
    return this.reports.listForPlatform(user.id, statusParam(status));
  }

  @Patch('platform/:reportId')
  async resolvePlatform(
    @Req() req: Request,
    @Param('reportId') reportId: string,
    @Body() body: ResolveReportDto,
  ) {
    const user = await getSessionUser(req);
    return this.reports.resolveForPlatform(user.id, reportId, body);
  }
}

/** File de modération d'une communauté. */
@Controller('communities/:id/reports')
export class CommunityReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get()
  async list(
    @Req() req: Request,
    @Param('id') id: string,
    @Query('status') status?: string,
  ) {
    const user = await getSessionUser(req);
    return this.reports.listForCommunity(id, user.id, statusParam(status));
  }

  @Patch(':reportId')
  async resolve(
    @Req() req: Request,
    @Param('id') id: string,
    @Param('reportId') reportId: string,
    @Body() body: ResolveReportDto,
  ) {
    const user = await getSessionUser(req);
    return this.reports.resolveForCommunity(id, user.id, reportId, body);
  }
}
