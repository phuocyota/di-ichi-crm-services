import {
  SetMetadata,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Put,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { OnlineClassroomSettingsService } from './online-classroom-settings.service';
import { onlineFlag } from './online-classroom-flags';
import {
  EndOnlineSessionDto,
  OnlineAdmissionDto,
  OnlineClassroomSettingsDto,
  UpdateOnlineSessionDto,
} from './dto/online-session.dto';
import { User } from 'src/common/decorator/user.decorator';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import {
  ClassroomParticipantDto,
  LiveClassroomJoinResponseDto,
  KickParticipantResponseDto,
} from './dto/live-classroom-response.dto';
import { OnlineScheduleQueryDto } from './dto/online-schedule-query.dto';
import { UpdateClassroomPermissionDto } from './dto/update-classroom-permission.dto';
import {
  ScheduleConfirmationResponseDto,
  TeacherOnlineScheduleDto,
} from './dto/schedule-confirmation-response.dto';
import { LiveClassroomGateway } from './live-classroom.gateway';
import { LiveClassroomService } from './live-classroom.service';

@ApiTags('Lớp học LiveKit')
@ApiBearerAuth('access-token')
@Controller()
export class LiveClassroomController {
  constructor(
    private readonly service: LiveClassroomService,
    private readonly gateway: LiveClassroomGateway,
    private readonly settings: OnlineClassroomSettingsService,
  ) {}

  @Get('schedule/:scheduleId/online-session')
  @ApiOperation({ summary: 'Xem trạng thái buổi học online' })
  getOnlineSession(
    @Param('scheduleId', ParseUUIDPipe) id: string,
    @User() user: JwtPayload,
  ) {
    return this.service.getOnlineSession(id, user);
  }

  @Patch('schedule/:scheduleId/online-session')
  @ApiOperation({ summary: 'Cấu hình buổi học online' })
  configureOnlineSession(
    @Param('scheduleId', ParseUUIDPipe) id: string,
    @Body() dto: UpdateOnlineSessionDto,
    @User() user: JwtPayload,
  ) {
    return this.service.configureOnlineSession(id, dto, user);
  }

  @SetMetadata('onlineWorkflow', true)
  @Post('schedule/:scheduleId/online-session/start')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Bắt đầu buổi học online' })
  startOnlineSession(
    @Param('scheduleId', ParseUUIDPipe) id: string,
    @User() user: JwtPayload,
  ) {
    return this.service.startOnlineSession(id, user);
  }

  @SetMetadata('onlineWorkflow', true)
  @Post('schedule/:scheduleId/online-session/end')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Kết thúc buổi học online' })
  endOnlineSession(
    @Param('scheduleId', ParseUUIDPipe) id: string,
    @Body() dto: EndOnlineSessionDto,
    @User() user: JwtPayload,
  ) {
    return this.service.endOnlineSession(id, dto, user);
  }

  @Post('schedule/:scheduleId/online-session/admissions/:studentId')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Giáo viên cho phép học viên bị mời ra vào lại' })
  decideAdmission(
    @Param('scheduleId', ParseUUIDPipe) id: string,
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Body() dto: OnlineAdmissionDto,
    @User() user: JwtPayload,
  ) {
    return this.service.decideAdmission(id, studentId, dto, user);
  }

  @Get('online-classroom/settings')
  @ApiOperation({ summary: 'Admin xem cấu hình online theo chi nhánh' })
  getSettings(@User() user: JwtPayload) {
    return this.settings.getSettings(user);
  }

  @Put('online-classroom/settings')
  @ApiOperation({ summary: 'Admin cập nhật cấu hình online theo chi nhánh' })
  putSettings(
    @Body() dto: OnlineClassroomSettingsDto,
    @User() user: JwtPayload,
  ) {
    return this.settings.putSettings(dto, user);
  }

  @SetMetadata('onlineWorkflow', true)
  @Post('schedule/:scheduleId/livekit/join')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Kiểm tra quyền và cấp token tham gia LiveKit' })
  @ApiOkResponse({ type: LiveClassroomJoinResponseDto })
  async join(
    @Param('scheduleId', ParseUUIDPipe) scheduleId: string,
    @User() user: JwtPayload,
  ) {
    const result = await this.service.join(scheduleId, user);
    if (result.isHost && !onlineFlag('ONLINE_SESSION_LIFECYCLE_ENABLED')) {
      await this.gateway.emitClassroomStarted({
        scheduleId,
        startedAt: new Date().toISOString(),
      });
    }
    return result;
  }

  @Get('schedule/:scheduleId/participants')
  @ApiOperation({ summary: 'Danh sách học sinh và quyền trong lớp LiveKit' })
  @ApiOkResponse({ type: [ClassroomParticipantDto] })
  listParticipants(
    @Param('scheduleId', ParseUUIDPipe) scheduleId: string,
    @User() user: JwtPayload,
  ) {
    return this.service.listParticipants(scheduleId, user);
  }

  @Delete('schedule/:scheduleId/participants/:identity')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Ngắt kết nối LiveKit hiện tại của học sinh trong lớp',
  })
  @ApiOkResponse({ type: KickParticipantResponseDto })
  async kickParticipant(
    @Param('scheduleId', ParseUUIDPipe) scheduleId: string,
    @Param('identity') identity: string,
    @User() user: JwtPayload,
  ) {
    const result = await this.service.kickParticipant(
      scheduleId,
      identity,
      user,
    );
    if (!onlineFlag('ONLINE_KICK_BAN_ENABLED'))
      await this.gateway.emitParticipantKicked({ scheduleId, identity });
    return result;
  }

  @Post('schedule/:scheduleId/teacher-confirmation')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Giáo viên xác nhận lịch được phân công' })
  @ApiOkResponse({ type: ScheduleConfirmationResponseDto })
  confirmSchedule(
    @Param('scheduleId', ParseUUIDPipe) scheduleId: string,
    @User() user: JwtPayload,
  ) {
    return this.service.confirmSchedule(scheduleId, user);
  }

  @Get('teacher/schedules/online')
  @ApiOperation({ summary: 'Lấy lịch dạy online của giáo viên đăng nhập' })
  @ApiOkResponse({ type: [TeacherOnlineScheduleDto] })
  listTeacherSchedules(
    @User() user: JwtPayload,
    @Query() query: OnlineScheduleQueryDto,
  ) {
    return this.service.listTeacherSchedules(user, query);
  }

  @Get('student/schedules/online')
  @ApiOperation({ summary: 'Lấy lịch học online của học sinh đăng nhập' })
  listStudentSchedules(
    @User() user: JwtPayload,
    @Query() query: OnlineScheduleQueryDto,
  ) {
    return this.service.listStudentSchedules(user, query);
  }

  @Patch('schedule/:scheduleId/participants/:studentId/permissions')
  @ApiOperation({ summary: 'Giáo viên cập nhật quyền học sinh trong buổi học' })
  async updatePermissions(
    @Param('scheduleId', ParseUUIDPipe) scheduleId: string,
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Body() dto: UpdateClassroomPermissionDto,
    @User() user: JwtPayload,
  ) {
    const result = await this.service.updateStudentPermissions(
      scheduleId,
      studentId,
      dto,
      user,
    );
    await this.gateway.emitPermissionChanged(result);
    return result;
  }
}
