import { Controller, Get, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { User } from 'src/common/decorator/user.decorator';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { Permission } from '../permission/permission.decorator';
import { WorkShiftsService } from './work-shifts.service';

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
