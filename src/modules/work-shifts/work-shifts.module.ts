import { Module } from '@nestjs/common';
import { WorkShiftsController } from './work-shifts.controller';
import { WorkShiftsSelfController } from './work-shifts-self.controller';
import { WorkShiftsService } from './work-shifts.service';
import { WorkRosterService } from './work-roster.service';
import { BranchScopeModule } from 'src/common/branch-scope/branch-scope.module';
import { StaffModule } from '../staff/staff.module';

@Module({
  imports: [BranchScopeModule, StaffModule],
  controllers: [WorkShiftsController, WorkShiftsSelfController],
  providers: [WorkShiftsService, WorkRosterService],
})
export class WorkShiftsModule {}
