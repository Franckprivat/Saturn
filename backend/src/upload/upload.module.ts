import { Module } from '@nestjs/common';
import { UploadController } from './upload.controller';

/** Module d'envoi de fichiers (disque local ou Cloudflare R2). */
@Module({
  controllers: [UploadController],
})
export class UploadModule {}
