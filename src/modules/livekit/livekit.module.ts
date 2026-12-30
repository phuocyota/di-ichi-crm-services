import { OnlineRoomCleanupService } from './online-room-cleanup.service';
import { BranchScopeModule } from 'src/common/branch-scope/branch-scope.module';
import { OnlineClassroomCommitSubscriber } from './online-classroom-commit.subscriber';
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
import { LiveKitEgressService } from './livekit-egress.service';

@Module({
  imports: [
    BranchScopeModule,
    TypeOrmModule.forFeature([
      LiveKitSessionEntity,
      LiveKitParticipantSessionEntity,
      LiveKitRecordingEntity,
      UserAccountEntity,
    ]),
  ],
  controllers: [LiveKitController],
  providers: [
    OnlineRoomCleanupService,
    OnlineClassroomCommitSubscriber,
    LiveKitService,
    LiveKitEgressService,
    LiveKitSessionStoreService,
    LiveKitWebhookService,
  ],
  exports: [
    LiveKitService,
    LiveKitEgressService,
    LiveKitSessionStoreService,
    LiveKitWebhookService,
    OnlineRoomCleanupService,
  ],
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
