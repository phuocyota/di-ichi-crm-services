import { Module } from '@nestjs/common';
import { WorkShiftsController } from './work-shifts.controller';
import { WorkShiftsSelfController } from './work-shifts-self.controller';
import { WorkShiftsService } from './work-shifts.service';
import { WorkRosterService } from './work-roster.service';
import { BranchScopeModule } from 'src/common/branch-scope/branch-scope.module';
import { StaffModule } from '../staff/staff.module';
import { DepartmentModule } from '../department/department.module';

@Module({
  imports: [BranchScopeModule, StaffModule, DepartmentModule],
  controllers: [WorkShiftsController, WorkShiftsSelfController],
  providers: [WorkShiftsService, WorkRosterService],
})
export class WorkShiftsModule {}
