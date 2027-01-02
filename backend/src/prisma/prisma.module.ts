import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';

/** Module global d'accès à la base PostgreSQL (Prisma). */
@Global()
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}
