import { Module } from '@nestjs/common';
import { PortalService } from '../portal/portal.service';
import { LessonLibraryController } from './lesson-library.controller';
import { LessonLibraryService } from './lesson-library.service';
@Module({
  controllers: [LessonLibraryController],
  providers: [LessonLibraryService, PortalService],
})
export class LessonLibraryModule {}
