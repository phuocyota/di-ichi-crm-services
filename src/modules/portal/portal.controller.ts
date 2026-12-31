import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Res,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { User } from 'src/common/decorator/user.decorator';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { PortalService } from './portal.service';
import {
  PortalAnswersDto,
  PortalAttendanceDto,
  PortalGradeDto,
  PortalHomeworkDto,
  PortalProgressDto,
  PortalRecordDto,
  PortalSubmissionDto,
} from './portal.dto';
import { CreateScoreDto } from '../score/dto/create-score.dto';

@ApiTags('Teacher / Student Portal')
@ApiBearerAuth('access-token')
@Controller('portal')
export class PortalController {
  constructor(private readonly service: PortalService) {}
  @Get('profile')
  @ApiOperation({ summary: 'Hồ sơ người dùng cổng giáo viên/học viên' })
  profile(@User() user: JwtPayload) {
    return this.service.profile(user);
  }
  @Post('profile/avatar')
  @ApiOperation({ summary: 'Đổi ảnh đại diện (JPG, PNG, WEBP; tối đa 5 MB)' })
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 5 * 1024 * 1024, files: 1 },
    }),
  )
  avatar(
    @User() user: JwtPayload,
    @UploadedFile()
    file?: { buffer: Buffer; originalname: string; size: number },
  ) {
    return this.service.updateAvatar(user, file);
  }
  @Get('records')
  @ApiOperation({
    summary:
      'Bài giảng, quiz, học liệu, điểm danh... của các lớp được phân công, kèm tệp đính kèm',
  })
  records(@User() user: JwtPayload) {
    return this.service.records(user);
  }
  @Post('records') create(@User() u: JwtPayload, @Body() dto: PortalRecordDto) {
    return this.service.saveRecord(u, dto);
  }
  @Patch('records/:id') update(
    @User() u: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PortalRecordDto,
  ) {
    return this.service.saveRecord(u, dto, id);
  }
  @Delete('records/:id') remove(
    @User() u: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.deleteRecord(u, id);
  }
  @Post('homework') homework(
    @User() u: JwtPayload,
    @Body() dto: PortalHomeworkDto,
  ) {
    return this.service.homework(u, dto);
  }
  @Patch('homework/:id') editHomework(
    @User() u: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PortalHomeworkDto,
  ) {
    return this.service.homework(u, dto, id);
  }
  @Post('scores') score(@User() u: JwtPayload, @Body() dto: CreateScoreDto) {
    return this.service.saveScore(u, dto);
  }
  @Patch('scores/:id') editScore(
    @User() u: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateScoreDto,
  ) {
    return this.service.saveScore(u, dto, id);
  }
  @Post('homework/:id/submissions') submit(
    @User() u: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PortalSubmissionDto,
  ) {
    return this.service.submit(u, id, dto);
  }
  @Patch('submissions/:id/grade') grade(
    @User() u: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PortalGradeDto,
  ) {
    return this.service.grade(u, id, dto);
  }
  @Patch('schedules/:id/attendance') attendance(
    @User() u: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PortalAttendanceDto,
  ) {
    return this.service.attendance(u, id, dto);
  }
  @Post('quizzes/:id/attempts') start(
    @User() u: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.startAttempt(u, id);
  }
  @Patch('attempts/:id/answers') answers(
    @User() u: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PortalAnswersDto,
  ) {
    return this.service.answers(u, id, dto.answers, false);
  }
  @Post('attempts/:id/submit') finish(
    @User() u: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PortalAnswersDto,
  ) {
    return this.service.answers(u, id, dto.answers, true);
  }
  @Patch('lessons/:id/progress') progress(
    @User() u: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: PortalProgressDto,
  ) {
    return this.service.progress(u, id, dto.percent);
  }
  @Post('files')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 50 * 1024 * 1024, files: 1 },
    }),
  )
  upload(
    @User() u: JwtPayload,
    @UploadedFile()
    file: {
      buffer: Buffer;
      originalname: string;
      mimetype: string;
      size: number;
    },
  ) {
    return this.service.upload(u, file);
  }
  @Get('files/:id')
  async file(
    @User() u: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Res() res: Response,
  ) {
    const file = await this.service.file(u, id);
    if (file.url) {
      res.redirect(file.url);
      return;
    }
    res.setHeader('Content-Type', 'application/octet-stream');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename*=UTF-8''${encodeURIComponent(file.name)}`,
    );
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.send(file.buffer);
  }
  @Patch('notifications/:id/read') read(
    @User() u: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.readNotification(u, id);
  }
}
