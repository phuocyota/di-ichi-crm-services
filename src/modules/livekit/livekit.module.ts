import {
  MiddlewareConsumer,
  Module,
  NestModule,
  RequestMethod,
} from '@nestjs/common';
import type { RawBodyRequest } from '@nestjs/common';
import { raw, Request } from 'express';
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
export class LiveKitModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer
      .apply(
        raw({
          type: 'application/webhook+json',
          verify: (request, _response, buffer) => {
            (request as RawBodyRequest<Request>).rawBody = buffer;
          },
        }),
      )
      .forRoutes({ path: 'livekit/webhook', method: RequestMethod.POST });
  }
}
