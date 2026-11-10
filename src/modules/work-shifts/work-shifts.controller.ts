import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from 'src/common/decorator/roles.decorator';
import { User } from 'src/common/decorator/user.decorator';
import { RolesGuard } from 'src/common/guard/roles.guard';
import { UserType } from 'src/common/enum/user-type.enum';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { WorkShiftsService } from './work-shifts.service';
import { GetWorkShiftsDto, SaveWorkShiftsDto } from './work-shifts.dto';
import {
  AssignEmployeeShiftsDto,
  CreateDayOffDto,
  DeleteDayOffQueryDto,
  ReplaceWorkPersonDto,
  RevisionQueryDto,
  SwapWorkShiftDto,
} from './work-roster-actions.dto';

@ApiTags('Ca làm')
@ApiBearerAuth('access-token')
@Controller('work-shifts')
@Roles(UserType.ADMIN, UserType.SUPER_ADMIN)
@UseGuards(RolesGuard)
export class WorkShiftsController {
  constructor(private readonly service: WorkShiftsService) {}
  @Get('branches/:branchId')
  @ApiOperation({ summary: 'Đọc cấu hình ca làm theo cơ sở' })
  get(
    @User() user: JwtPayload,
    @Param('branchId', ParseUUIDPipe) branchId: string,
    @Query() query: GetWorkShiftsDto,
  ) {
    return this.service.snapshot(user, branchId, query);
  }
  @Put('branches/:branchId')
  @ApiOperation({
    summary: 'Lưu ca làm và phân lịch theo cơ sở, có kiểm tra revision',
  })
  save(
    @User() user: JwtPayload,
    @Param('branchId', ParseUUIDPipe) branchId: string,
    @Body() dto: SaveWorkShiftsDto,
  ) {
    return this.service.configure(user, branchId, dto);
  }
  @Post('branches/:branchId/employee-assignments')
  @ApiOperation({ summary: 'Phân nhân viên vào ca làm (nhiều lịch một lần)' })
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
