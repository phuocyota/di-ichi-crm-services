import { PortalReferenceModule } from './portal-reference.subscriber';
import { Module } from '@nestjs/common';
import { PortalController } from './portal.controller';
import { PortalService } from './portal.service';
import {
  ClassLessonPlanController,
  LessonPlanController,
} from './lesson-plan.controller';
import { LessonPlanService } from './lesson-plan.service';
import { ElearningController } from './elearning.controller';
import { ElearningService } from './elearning.service';
import { LessonProgressService } from './lesson-progress.service';
import { RealtimeModule } from 'src/realtime/realtime.module';
import { LessonProgressGateway } from './lesson-progress.gateway';
@Module({
  imports: [RealtimeModule, PortalReferenceModule],
  controllers: [
    ClassLessonPlanController,
    PortalController,
    LessonPlanController,
    ElearningController,
  ],
  providers: [
    PortalService,
    LessonPlanService,
    ElearningService,
    LessonProgressService,
    LessonProgressGateway,
  ],
})
export class PortalModule {}
