import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { User } from 'src/common/decorator/user.decorator';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { Permission } from '../permission/permission.decorator';
import { WorkShiftsService } from './work-shifts.service';
import { WorkSelfScheduleQueryDto } from './work-self-schedule.dto';

/** Nhân viên tự chấm công ca làm của chính mình (app Di-Ichi-Employee). */
@ApiTags('Ca làm')
@ApiBearerAuth('access-token')
@Controller('work-shifts/me')
@Permission('workShift.checkIn')
export class WorkShiftsSelfController {
  constructor(private readonly service: WorkShiftsService) {}
  @Get('today')
  @ApiOperation({
    summary:
      'Ca làm hôm nay của nhân viên đang đăng nhập kèm trạng thái chấm công',
  })
  today(@User() user: JwtPayload) {
    return this.service.todayForSelf(user);
  }
  @Get('schedule')
  @ApiOperation({
    summary:
      'Lịch làm của nhân viên đang đăng nhập trong khoảng ngày kèm trạng thái chấm công',
  })
  schedule(@User() user: JwtPayload, @Query() query: WorkSelfScheduleQueryDto) {
    return this.service.scheduleForSelf(user, query.from, query.to);
  }
  @Post('assignments/:assignmentId/check-in')
  @ApiOperation({ summary: 'Nhân viên tự check-in ca hôm nay (giờ server)' })
  checkIn(
    @User() user: JwtPayload,
    @Param('assignmentId', ParseUUIDPipe) assignmentId: string,
  ) {
    return this.service.selfCheckIn(user, assignmentId);
  }
  @Post('assignments/:assignmentId/check-out')
  @ApiOperation({
    summary: 'Nhân viên tự check-out ca đã check-in (giờ server)',
  })
  checkOut(
    @User() user: JwtPayload,
    @Param('assignmentId', ParseUUIDPipe) assignmentId: string,
  ) {
    return this.service.selfCheckOut(user, assignmentId);
  }
}
