import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  Param,
  ParseEnumPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  Res,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { User } from 'src/common/decorator/user.decorator';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { WorkShiftsService } from './work-shifts.service';
import { sendAttendancePhoto } from './work-attendance-photo.response';
import { CorrectAttendanceCheckDto } from './work-attendance-check.dto';
import { WorkSelfScheduleQueryDto } from './work-self-schedule.dto';
import { GetWorkShiftsDto, SaveWorkShiftsDto } from './work-shifts.dto';
import {
  CreateWorkEmployeeDto,
  UpdateWorkEmployeeDto,
} from './create-work-employee.dto';
import { SaveWorkDepartmentDto } from './work-department.dto';
import { WorkDirectoryKind, WorkDirectoryQueryDto } from './work-directory.dto';
import {
  CreateWorkTeacherDto,
  UpdateWorkTeacherDto,
  WorkClassScheduleQueryDto,
} from './work-hrm-staff.dto';
import {
  AssignEmployeeShiftsDto,
  CreateDayOffDto,
  DeleteDayOffQueryDto,
  ReplaceWorkPersonDto,
  RevisionQueryDto,
  SwapWorkShiftDto,
} from './work-roster-actions.dto';
import { CrossBranchScope } from 'src/common/branch-scope/cross-branch.decorator';
import {
  SUPER_HRM_ROLE,
  WORK_SHIFT_EMPLOYEE_CREATE_PERMISSION,
} from './work-shift.permissions';

const employeeCreateScope = {
  role: SUPER_HRM_ROLE.code,
  permission: WORK_SHIFT_EMPLOYEE_CREATE_PERMISSION,
};

@ApiTags('Ca làm')
@ApiBearerAuth('access-token')
/**
 * Đọc: quản trị viên của cơ sở hoặc người có `workShift.read`/`workShift.assign`.
 * Ghi: quyền `workShift.assign` để phân ca và `workShift.employee.create` để thêm hồ sơ.
 * Tài khoản có vai trò toàn cục `super_hrm` được thao tác mọi cơ sở: request chạy trong phạm vi
 * chi nhánh ở route `:branchId` (`CrossBranchScope`).
 */
@CrossBranchScope({ param: 'branchId', role: SUPER_HRM_ROLE.code })
@Controller('work-shifts')
export class WorkShiftsController {
  constructor(private readonly service: WorkShiftsService) {}
  @Get('branches')
  @CrossBranchScope({ role: SUPER_HRM_ROLE.code })
  @ApiOperation({
    summary:
      'Danh sách cơ sở được phân lịch trên HRM (super_hrm: mọi cơ sở; còn lại: cơ sở của tài khoản)',
  })
  branches(@User() user: JwtPayload) {
    return this.service.branches(user);
  }
  @Get('employee-branches')
  @CrossBranchScope(employeeCreateScope)
  @ApiOperation({ summary: 'Danh sách chi nhánh để tạo nhân viên HRM' })
  employeeBranches(@User() user: JwtPayload) {
    return this.service.employeeBranches(user);
  }
  @Get('branches/:branchId')
  @ApiOperation({
    summary:
      'Đọc cấu hình ca làm và phân lịch theo cơ sở (admin hoặc quyền workShift.read)',
  })
  get(
    @User() user: JwtPayload,
    @Param('branchId', ParseUUIDPipe) branchId: string,
    @Query() query: GetWorkShiftsDto,
  ) {
    return this.service.snapshot(user, branchId, query);
  }
  @Get('branches/:branchId/attendance-photos/:fileId')
  @ApiOperation({
    summary:
      'Ảnh nhân viên chụp khi tự check-in, thuộc chấm công của cơ sở (admin hoặc quyền workShift.read)',
  })
  async attendancePhoto(
    @User() user: JwtPayload,
    @Param('branchId', ParseUUIDPipe) branchId: string,
    @Param('fileId', ParseUUIDPipe) fileId: string,
    @Res() res: Response,
  ) {
    sendAttendancePhoto(
      res,
      await this.service.branchAttendancePhoto(user, branchId, fileId),
    );
  }
  @Get('branches/:branchId/attendance-checks')
  @ApiOperation({
    summary:
      'Lịch sử từng lần nhân viên tự check-in/check-out của cơ sở theo khoảng ngày (admin hoặc quyền workShift.read)',
  })
  attendanceChecks(
    @User() user: JwtPayload,
    @Param('branchId', ParseUUIDPipe) branchId: string,
    @Query() query: WorkSelfScheduleQueryDto,
  ) {
    return this.service.branchAttendanceChecks(
      user,
      branchId,
      query.from,
      query.to,
    );
  }
  @Patch('branches/:branchId/attendance-checks/:id')
  @ApiOperation({
    summary:
      'Nhân sự sửa giờ một lần check của nhân viên (quyền workShift.attendance.correct)',
  })
  correctAttendanceCheck(
    @User() user: JwtPayload,
    @Param('branchId', ParseUUIDPipe) branchId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CorrectAttendanceCheckDto,
  ) {
    return this.service.correctAttendanceCheck(user, branchId, id, dto);
  }
  @Get('branches/:branchId/employees')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Danh sách nhân viên CSKH/Sale của cơ sở để phân ca',
  })
  employees(
    @User() user: JwtPayload,
    @Param('branchId', ParseUUIDPipe) branchId: string,
  ) {
    return this.service.employees(user, branchId);
  }
  @Get('branches/:branchId/directory/:kind')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary: 'Danh sách học viên hoặc giáo viên của chi nhánh trên HRM',
  })
  directory(
    @User() user: JwtPayload,
    @Param('branchId', ParseUUIDPipe) branchId: string,
    @Param('kind', new ParseEnumPipe(WorkDirectoryKind))
    kind: WorkDirectoryKind,
    @Query() query: WorkDirectoryQueryDto,
  ) {
    return this.service.directory(user, branchId, kind, query);
  }
  @Post('branches/:branchId/employees')
  @Header('Cache-Control', 'no-store')
  @CrossBranchScope({ ...employeeCreateScope, param: 'branchId' })
  @ApiOperation({
    summary:
      'Thêm nhân viên theo phòng ban tại chi nhánh (quyền workShift.employee.create)',
  })
  createEmployee(
    @User() user: JwtPayload,
    @Param('branchId', ParseUUIDPipe) branchId: string,
    @Body() dto: CreateWorkEmployeeDto,
  ) {
    return this.service.createEmployee(user, branchId, dto);
  }
  @Patch('branches/:branchId/employees/:id')
  @ApiOperation({ summary: 'Cập nhật hồ sơ nhân viên tại chi nhánh' })
  updateEmployee(
    @User() user: JwtPayload,
    @Param('branchId', ParseUUIDPipe) branchId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateWorkEmployeeDto,
  ) {
    return this.service.updateEmployee(user, branchId, id, dto);
  }
  @Delete('branches/:branchId/employees/:id')
  @ApiOperation({
    summary:
      'Cho nhân viên kinh doanh nghỉ việc: khóa tài khoản, giữ lịch sử (quyền workShift.employee.delete)',
  })
  deactivateEmployee(
    @User() user: JwtPayload,
    @Param('branchId', ParseUUIDPipe) branchId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.deactivateEmployee(user, branchId, id);
  }
  @Get('branches/:branchId/specialties')
  @ApiOperation({ summary: 'Danh mục chuyên môn cho form giáo viên trên HRM' })
  specialties(
    @User() user: JwtPayload,
    @Param('branchId', ParseUUIDPipe) branchId: string,
  ) {
    return this.service.specialties(user, branchId);
  }
  @Post('branches/:branchId/teachers')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary:
      'Thêm giáo viên kèm tài khoản app giáo viên (quyền workShift.teacher.manage)',
  })
  createTeacher(
    @User() user: JwtPayload,
    @Param('branchId', ParseUUIDPipe) branchId: string,
    @Body() dto: CreateWorkTeacherDto,
  ) {
    return this.service.createTeacher(user, branchId, dto);
  }
  @Patch('branches/:branchId/teachers/:id')
  @ApiOperation({ summary: 'Cập nhật hồ sơ giáo viên tại chi nhánh' })
  updateTeacher(
    @User() user: JwtPayload,
    @Param('branchId', ParseUUIDPipe) branchId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateWorkTeacherDto,
  ) {
    return this.service.updateTeacher(user, branchId, id, dto);
  }
  @Delete('branches/:branchId/teachers/:id')
  @ApiOperation({
    summary:
      'Cho giáo viên nghỉ việc (từ chối nếu còn buổi dạy sắp tới; lịch học do admin xử lý)',
  })
  deactivateTeacher(
    @User() user: JwtPayload,
    @Param('branchId', ParseUUIDPipe) branchId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.deactivateTeacher(user, branchId, id);
  }
  @Get('branches/:branchId/class-schedules')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({
    summary:
      'Lịch học của chi nhánh, chỉ xem (quyền workShift.classSchedule.read); thao tác qua CRM admin',
  })
  classSchedules(
    @User() user: JwtPayload,
    @Param('branchId', ParseUUIDPipe) branchId: string,
    @Query() query: WorkClassScheduleQueryDto,
  ) {
    return this.service.classSchedules(user, branchId, query);
  }
  @Get('branches/:branchId/departments')
  @ApiOperation({ summary: 'Danh sách phòng ban (dùng chung mọi chi nhánh)' })
  departments(
    @User() user: JwtPayload,
    @Param('branchId', ParseUUIDPipe) branchId: string,
  ) {
    return this.service.departments(user, branchId);
  }
  @Post('branches/:branchId/departments')
  // Phòng ban không thuộc chi nhánh: super_hrm ghi ngoài phạm vi chi nhánh, người khác bị từ chối.
  @CrossBranchScope({ role: SUPER_HRM_ROLE.code })
  @ApiOperation({
    summary: 'Thêm phòng ban (dùng chung mọi chi nhánh, chỉ super_hrm)',
  })
  createDepartment(
    @User() user: JwtPayload,
    @Param('branchId', ParseUUIDPipe) branchId: string,
    @Body() dto: SaveWorkDepartmentDto,
  ) {
    return this.service.saveDepartment(user, branchId, dto);
  }
  @Patch('branches/:branchId/departments/:id')
  // Phòng ban không thuộc chi nhánh: super_hrm ghi ngoài phạm vi chi nhánh, người khác bị từ chối.
  @CrossBranchScope({ role: SUPER_HRM_ROLE.code })
  @ApiOperation({
    summary: 'Cập nhật phòng ban (dùng chung mọi chi nhánh, chỉ super_hrm)',
  })
  updateDepartment(
    @User() user: JwtPayload,
    @Param('branchId', ParseUUIDPipe) branchId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SaveWorkDepartmentDto,
  ) {
    return this.service.saveDepartment(user, branchId, dto, id);
  }
  @Get('branches/:branchId/employee-drafts')
  @ApiOperation({ summary: 'Hồ sơ nhân sự đang chờ gán chi nhánh' })
  employeeDrafts(
    @User() user: JwtPayload,
    @Param('branchId', ParseUUIDPipe) branchId: string,
  ) {
    return this.service.employeeDrafts(user, branchId);
  }
  @Post('branches/:branchId/employee-drafts')
  @CrossBranchScope({ ...employeeCreateScope, param: 'branchId' })
  @ApiOperation({ summary: 'Lưu hồ sơ nhân sự chờ gán chi nhánh' })
  createEmployeeDraft(
    @User() user: JwtPayload,
    @Param('branchId', ParseUUIDPipe) branchId: string,
    @Body() dto: CreateWorkEmployeeDto,
  ) {
    return this.service.saveEmployeeDraft(user, branchId, dto);
  }
  @Patch('branches/:branchId/employee-drafts/:id')
  @ApiOperation({ summary: 'Cập nhật hồ sơ nhân sự đang chờ' })
  updateEmployeeDraft(
    @User() user: JwtPayload,
    @Param('branchId', ParseUUIDPipe) branchId: string,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateWorkEmployeeDto,
  ) {
    return this.service.saveEmployeeDraft(user, branchId, dto, id);
  }
  @Post('branches/:branchId/employee-drafts/:id/attach')
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Gán hồ sơ nhân sự vào chi nhánh đang quản lý' })
  attachEmployeeDraft(
    @User() user: JwtPayload,
    @Param('branchId', ParseUUIDPipe) branchId: string,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.attachEmployeeDraft(user, branchId, id);
  }
  @Put('branches/:branchId')
  @ApiOperation({
    summary:
      'Lưu ca làm và phân lịch theo cơ sở, có kiểm tra revision (quyền workShift.assign)',
  })
  save(
    @User() user: JwtPayload,
    @Param('branchId', ParseUUIDPipe) branchId: string,
    @Body() dto: SaveWorkShiftsDto,
  ) {
    return this.service.configure(user, branchId, dto);
  }
  @Post('branches/:branchId/employee-assignments')
  @ApiOperation({
    summary:
      'Phân nhân viên vào ca làm, nhiều lịch một lần (quyền workShift.assign)',
  })
  assign(
    @User() user: JwtPayload,
    @Param('branchId', ParseUUIDPipe) branchId: string,
    @Body() dto: AssignEmployeeShiftsDto,
  ) {
    return this.service.assignEmployees(user, branchId, dto);
  }
  @Post('branches/:branchId/assignments/:assignmentId/swap-shift')
  @ApiOperation({ summary: 'Đổi ca của một lịch nhân viên' })
  swap(
    @User() user: JwtPayload,
    @Param('branchId', ParseUUIDPipe) branchId: string,
    @Param('assignmentId', ParseUUIDPipe) assignmentId: string,
    @Body() dto: SwapWorkShiftDto,
  ) {
    return this.service.swapShift(user, branchId, assignmentId, dto);
  }
  @Post('branches/:branchId/assignments/:assignmentId/replace')
  @ApiOperation({
    summary: 'Thay người trong một lịch (nhân viên hoặc giáo viên)',
  })
  replace(
    @User() user: JwtPayload,
    @Param('branchId', ParseUUIDPipe) branchId: string,
    @Param('assignmentId', ParseUUIDPipe) assignmentId: string,
    @Body() dto: ReplaceWorkPersonDto,
  ) {
    return this.service.replacePerson(user, branchId, assignmentId, dto);
  }
  @Delete('branches/:branchId/assignments/:assignmentId')
  @ApiOperation({ summary: 'Xóa một lịch phân công' })
  remove(
    @User() user: JwtPayload,
    @Param('branchId', ParseUUIDPipe) branchId: string,
    @Param('assignmentId', ParseUUIDPipe) assignmentId: string,
    @Query() query: RevisionQueryDto,
  ) {
    return this.service.removeAssignment(
      user,
      branchId,
      assignmentId,
      query.revision,
    );
  }
  @Post('branches/:branchId/day-offs')
  @ApiOperation({ summary: 'Đăng ký ngày nghỉ (OFF) cho nhân sự' })
  createDayOff(
    @User() user: JwtPayload,
    @Param('branchId', ParseUUIDPipe) branchId: string,
    @Body() dto: CreateDayOffDto,
  ) {
    return this.service.createDayOff(user, branchId, dto);
  }
  @Delete('branches/:branchId/day-offs')
  @ApiOperation({ summary: 'Hủy ngày nghỉ (OFF) của nhân sự' })
  deleteDayOff(
    @User() user: JwtPayload,
    @Param('branchId', ParseUUIDPipe) branchId: string,
    @Query() query: DeleteDayOffQueryDto,
  ) {
    return this.service.deleteDayOff(user, branchId, query);
  }
}
