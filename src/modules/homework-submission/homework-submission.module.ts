import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ResourceOperationsModule } from 'src/modules/resource-operations.module';
import { HomeworkSubmissionController } from './homework-submission.controller';
import { HomeworkSubmissionEntity } from './homework-submission.entity';
import { HomeworkSubmissionService } from './homework-submission.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([HomeworkSubmissionEntity]),
    ResourceOperationsModule,
  ],
  controllers: [HomeworkSubmissionController],
  providers: [HomeworkSubmissionService],
  exports: [HomeworkSubmissionService],
})
export class HomeworkSubmissionModule {}
