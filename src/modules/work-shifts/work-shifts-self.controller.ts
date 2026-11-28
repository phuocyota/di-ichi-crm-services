import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { User } from 'src/common/decorator/user.decorator';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { Permission } from '../permission/permission.decorator';
import {
  CHECK_IN_PHOTO_MAX_BYTES,
  WorkShiftsService,
  type CheckInPhotoUpload,
} from './work-shifts.service';
import { WorkSelfScheduleQueryDto } from './work-self-schedule.dto';
import { sendAttendancePhoto } from './work-attendance-photo.response';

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
  @ApiOperation({
    summary:
      'Nhân viên tự check-in ca hôm nay kèm ảnh chụp tại chỗ (giờ server)',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['photo'],
      properties: {
        photo: {
          type: 'string',
          format: 'binary',
          description: 'Ảnh JPEG, PNG hoặc WebP, tối đa 5 MB',
        },
        reason: {
          type: 'string',
          maxLength: 500,
          description:
            'Lý do check-in muộn (bắt buộc khi check-in sau giờ bắt đầu ca)',
        },
      },
    },
  })
  @UseInterceptors(
    FileInterceptor('photo', {
      limits: { fileSize: CHECK_IN_PHOTO_MAX_BYTES, files: 1 },
    }),
  )
  checkIn(
    @User() user: JwtPayload,
    @Param('assignmentId', ParseUUIDPipe) assignmentId: string,
    @UploadedFile() photo?: CheckInPhotoUpload,
    // Multipart không đi qua DTO; service tự trim và giới hạn độ dài.
    @Body('reason') reason?: string,
  ) {
    return this.service.selfCheckIn(user, assignmentId, photo, reason);
  }
  @Post('assignments/:assignmentId/check-out')
  @ApiOperation({
    summary:
      'Nhân viên tự check-out ca đã check-in kèm ảnh chụp tại chỗ (giờ server); check-out sớm phải có lý do',
  })
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['photo'],
      properties: {
        photo: {
          type: 'string',
          format: 'binary',
          description: 'Ảnh JPEG, PNG hoặc WebP, tối đa 5 MB',
        },
        reason: {
          type: 'string',
          maxLength: 500,
          description:
            'Lý do check-out sớm (bắt buộc khi check-out trước giờ kết thúc ca)',
        },
      },
    },
  })
  @UseInterceptors(
    FileInterceptor('photo', {
      limits: { fileSize: CHECK_IN_PHOTO_MAX_BYTES, files: 1 },
    }),
  )
  checkOut(
    @User() user: JwtPayload,
    @Param('assignmentId', ParseUUIDPipe) assignmentId: string,
    @UploadedFile() photo?: CheckInPhotoUpload,
    // Multipart không đi qua DTO; service tự trim và giới hạn độ dài.
    @Body('reason') reason?: string,
  ) {
    return this.service.selfCheckOut(user, assignmentId, photo, reason);
  }
  @Get('attendance-photos/:fileId')
  @ApiOperation({
    summary:
      'Ảnh check-in/check-out của chính nhân viên đang đăng nhập (nhị phân)',
  })
  async photo(
    @User() user: JwtPayload,
    @Param('fileId', ParseUUIDPipe) fileId: string,
    @Res() res: Response,
  ) {
    sendAttendancePhoto(
      res,
      await this.service.selfAttendancePhoto(user, fileId),
    );
  }
}
