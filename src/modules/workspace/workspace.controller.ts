import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { User } from 'src/common/decorator/user.decorator';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { WorkspaceService } from './workspace.service';
import {
  WorkspaceNotifyDto,
  WorkspaceRecordDto,
  WorkspaceSchedulesDto,
} from './workspace.dto';
import { PortalAttendanceDto } from '../portal/portal.dto';

@ApiTags('CRM dashboards and workflows')
@ApiBearerAuth('access-token')
@Controller('workspace')
export class WorkspaceController {
  constructor(private readonly service: WorkspaceService) {}
  @Post('schedules/:id/attendance') attendance(
    @User() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PortalAttendanceDto,
  ) {
    return this.service.attendance(user, id, dto);
  }
  @Post('schedules') schedules(
    @User() user: JwtPayload,
    @Body() dto: WorkspaceSchedulesDto,
  ) {
    return this.service.createSchedules(
      user,
      dto.schedules.map((s) => ({ ...s })),
    );
  }
  @Post('notify') notify(
    @User() user: JwtPayload,
    @Body() dto: WorkspaceNotifyDto,
  ) {
    return this.service.notify(user, dto);
  }
  @Get('notifications') notifications(@User() user: JwtPayload) {
    return this.service.notifications(user);
  }
  @Get('schedule-alerts') scheduleAlerts(@User() user: JwtPayload) {
    return this.service.scheduleAlerts(user);
  }
  @Patch('notifications/read-all') readAll(@User() user: JwtPayload) {
    return this.service.readNotifications(user);
  }
  @Patch('notifications/:id/read') read(
    @User() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.readNotifications(user, id);
  }
  @Post('records') create(
    @User() user: JwtPayload,
    @Body() dto: WorkspaceRecordDto,
  ) {
    return this.service.saveRecord(user, dto);
  }
  @Patch('records/:id') update(
    @User() user: JwtPayload,
    @Body() dto: WorkspaceRecordDto,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.saveRecord(user, dto, id);
  }
  @Delete('records/:id') remove(
    @User() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.removeRecord(user, id);
  }
  @Get(':area')
  @ApiOperation({
    summary:
      'Tổng quan finance / reports / marketing / parents / staff từ dữ liệu thực',
  })
  snapshot(@User() user: JwtPayload, @Param('area') area: string) {
    return this.service.snapshot(user, area);
  }
}
