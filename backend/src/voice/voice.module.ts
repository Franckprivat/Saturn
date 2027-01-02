import { Module } from '@nestjs/common';
import { VoiceController } from './voice.controller';

/** Module des salons vocaux (LiveKit). */
@Module({ controllers: [VoiceController] })
export class VoiceModule {}
