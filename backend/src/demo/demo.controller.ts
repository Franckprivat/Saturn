import { Controller, Get } from '@nestjs/common';
import { getDemoConfig } from './demo.config';
import { Public } from '../auth/public.decorator';

/** Route publique /demo : identifiants du compte de démonstration s'il est activé. */
@Public()
@Controller('demo')
export class DemoController {
  // Public : le front affiche le bouton « Essayer la démo » seulement si actif.
  // Les identifiants sont publics par nature (compte partagé).
  @Get()
  status() {
    const { enabled, email, password } = getDemoConfig();
    return enabled ? { enabled, email, password } : { enabled };
  }
}
