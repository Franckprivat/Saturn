import { Controller, Get } from '@nestjs/common';
import { Public } from './auth/public.decorator';
import {
  emailEnabled,
  requireEmailVerification,
} from './auth/better-auth.instance';

/** Routes publiques de service : état du serveur et options visibles par les clients. */
@Public()
@Controller()
export class AppController {
  /** Réponse minimale à la racine (sonde de disponibilité) */
  @Get()
  root(): { name: string; status: string } {
    return { name: 'saturn-api', status: 'ok' };
  }

  /** Options visibles par le frontend (ex. prévenir que le reset par e-mail est désactivé). */
  @Get('public-config')
  publicConfig() {
    return { emailEnabled, requireEmailVerification };
  }

  /** Sonde de santé (Docker, supervision) */
  @Get('health')
  health(): { status: string } {
    return { status: 'ok' };
  }
}
