import { Module } from '@nestjs/common';
import { PortalController } from './portal.controller';
import { PortalService } from './portal.service';
import { LessonPlanController } from './lesson-plan.controller';
import { LessonPlanService } from './lesson-plan.service';
import { ElearningController } from './elearning.controller';
import { ElearningService } from './elearning.service';
@Module({
  controllers: [PortalController, LessonPlanController, ElearningController],
  providers: [PortalService, LessonPlanService, ElearningService],
})
export class PortalModule {}
