import { Module } from '@nestjs/common';
import { PortalController } from './portal.controller';
import { PortalService } from './portal.service';
import { LessonPlanController } from './lesson-plan.controller';
import { LessonPlanService } from './lesson-plan.service';
@Module({
  controllers: [PortalController, LessonPlanController],
  providers: [PortalService, LessonPlanService],
})
export class PortalModule {}
