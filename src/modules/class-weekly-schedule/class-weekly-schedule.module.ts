import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ResourceOperationsModule } from 'src/modules/resource-operations.module';
import { ClassWeeklyScheduleController } from './class-weekly-schedule.controller';
import { ClassWeeklyScheduleEntity } from './class-weekly-schedule.entity';
import { ClassWeeklyScheduleService } from './class-weekly-schedule.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([ClassWeeklyScheduleEntity]),
    ResourceOperationsModule,
  ],
  controllers: [ClassWeeklyScheduleController],
  providers: [ClassWeeklyScheduleService],
  exports: [ClassWeeklyScheduleService],
})
export class ClassWeeklyScheduleModule {}
