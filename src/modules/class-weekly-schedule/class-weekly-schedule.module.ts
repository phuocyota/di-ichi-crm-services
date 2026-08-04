import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CrmModule } from 'src/crm/crm.module';
import { ClassWeeklyScheduleController } from './class-weekly-schedule.controller';
import { ClassWeeklyScheduleEntity } from './class-weekly-schedule.entity';
import { ClassWeeklyScheduleService } from './class-weekly-schedule.service';

@Module({
  imports: [TypeOrmModule.forFeature([ClassWeeklyScheduleEntity]), CrmModule],
  controllers: [ClassWeeklyScheduleController],
  providers: [ClassWeeklyScheduleService],
  exports: [ClassWeeklyScheduleService],
})
export class ClassWeeklyScheduleModule {}
