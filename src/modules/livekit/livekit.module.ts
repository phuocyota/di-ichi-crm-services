import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { UserAccountEntity } from '../user-account/user-account.entity';
import { LiveKitController } from './livekit.controller';
import { LiveKitParticipantSessionEntity } from './livekit-participant-session.entity';
import { LiveKitRecordingEntity } from './livekit-recording.entity';
import { LiveKitSessionStoreService } from './livekit-session-store.service';
import { LiveKitSessionEntity } from './livekit-session.entity';
import { LiveKitWebhookService } from './livekit-webhook.service';
import { LiveKitService } from './livekit.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      LiveKitSessionEntity,
      LiveKitParticipantSessionEntity,
      LiveKitRecordingEntity,
      UserAccountEntity,
    ]),
  ],
  controllers: [LiveKitController],
  providers: [
    LiveKitService,
    LiveKitSessionStoreService,
    LiveKitWebhookService,
  ],
  exports: [LiveKitService, LiveKitSessionStoreService],
})
export class LiveKitModule {}
