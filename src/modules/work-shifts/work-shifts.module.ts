import { Module } from '@nestjs/common';
import { WorkShiftsController } from './work-shifts.controller';
import { WorkShiftsService } from './work-shifts.service';
import { WorkRosterService } from './work-roster.service';

@Module({
  controllers: [WorkShiftsController],
  providers: [WorkShiftsService, WorkRosterService],
})
export class WorkShiftsModule {}
