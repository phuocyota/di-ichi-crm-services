import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Res,
  SetMetadata,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { Public } from 'src/common/decorator/public.decorator';
import { User } from 'src/common/decorator/user.decorator';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import type { PlaybackPurpose } from './classroom-recording-token';
import { ClassroomRecordingService } from './classroom-recording.service';
import {
  CreateRecordingPlaybackDto,
  TeacherRecordingQueryDto,
} from './dto/classroom-recording.dto';

/** Các route gọi LiveKit Egress chạy theo workflow nhiều DB phase (không giữ transaction). */
const OnlineWorkflow = () => SetMetadata('onlineWorkflow', true);

@ApiTags('Ghi hình lớp học')
@ApiBearerAuth('access-token')
@Controller()
export class ClassroomRecordingController {
  constructor(private readonly service: ClassroomRecordingService) {}

  @OnlineWorkflow()
  @Get('schedule/:scheduleId/recordings/current')
  @ApiOperation({ summary: 'Trạng thái ghi hình hiện tại của buổi học' })
  current(
    @Param('scheduleId', ParseUUIDPipe) scheduleId: string,
    @User() user: JwtPayload,
  ) {
    return this.service.current(scheduleId, user);
  }

  @OnlineWorkflow()
  @Post('schedule/:scheduleId/recordings')
  @ApiOperation({ summary: 'Giáo viên chính bắt đầu ghi hình buổi học' })
  start(
    @Param('scheduleId', ParseUUIDPipe) scheduleId: string,
    @User() user: JwtPayload,
  ) {
    return this.service.start(scheduleId, user);
  }

  @OnlineWorkflow()
  @Post('schedule/:scheduleId/recordings/:recordingId/stop')
  @ApiOperation({ summary: 'Dừng ghi hình buổi học' })
  stop(
    @Param('scheduleId', ParseUUIDPipe) scheduleId: string,
    @Param('recordingId', ParseUUIDPipe) recordingId: string,
    @User() user: JwtPayload,
  ) {
    return this.service.stop(scheduleId, recordingId, user);
  }

  @OnlineWorkflow()
  @Get('schedule/:scheduleId/recordings')
  @ApiOperation({ summary: 'Danh sách bản ghi của buổi học' })
  listForSchedule(
    @Param('scheduleId', ParseUUIDPipe) scheduleId: string,
    @User() user: JwtPayload,
  ) {
    return this.service.listForSchedule(scheduleId, user);
  }

  @OnlineWorkflow()
  @Get('teacher/classroom-recordings')
  @ApiOperation({ summary: 'Bản ghi các buổi học của giáo viên đăng nhập' })
  listForTeacher(
    @User() user: JwtPayload,
    @Query() query: TeacherRecordingQueryDto,
  ) {
    return this.service.listForTeacher(user, query.limit);
  }

  @OnlineWorkflow()
  @Post('classroom-recordings/:recordingId/playback-url')
  @ApiOperation({ summary: 'Cấp link phát/tải bản ghi ngắn hạn' })
  playbackUrl(
    @Param('recordingId', ParseUUIDPipe) recordingId: string,
    @Body() dto: CreateRecordingPlaybackDto,
    @User() user: JwtPayload,
  ) {
    return this.service.playbackUrl(recordingId, user, dto.purpose);
  }

  @OnlineWorkflow()
  @Delete('classroom-recordings/:recordingId')
  @ApiOperation({ summary: 'Xoá bản ghi (giáo viên chính hoặc Admin)' })
  remove(
    @Param('recordingId', ParseUUIDPipe) recordingId: string,
    @User() user: JwtPayload,
  ) {
    return this.service.remove(recordingId, user);
  }
}

type Range = { start: number; end: number } | 'invalid' | null;

/** "bytes=a-b" | "bytes=a-" | "bytes=-n"; chỉ một khoảng. */
export function parseRange(header: string | undefined, size: number): Range {
  if (!header) return null;
  const match = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!match || (!match[1] && !match[2])) return 'invalid';
  let start: number;
  let end: number;
  if (!match[1]) {
    start = Math.max(0, size - Number(match[2]));
    end = size - 1;
  } else {
    start = Number(match[1]);
    end = match[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
  }
  if (start > end || start >= size) return 'invalid';
  return { start, end };
}

function fileName(startedAt: Date) {
  const pad = (n: number) => String(n).padStart(2, '0');
  const d = startedAt;
  return (
    'buoi-hoc-' +
    d.getFullYear() +
    pad(d.getMonth() + 1) +
    pad(d.getDate()) +
    '-' +
    pad(d.getHours()) +
    pad(d.getMinutes()) +
    '.mp4'
  );
}

/**
 * Phát/tải video. Thẻ <video> không gửi được header Authorization nên xác thực bằng token
 * ngắn hạn trong query (cấp bởi POST /classroom-recordings/:id/playback-url).
 */
@Public()
@ApiTags('Ghi hình lớp học')
@Controller('classroom-recordings')
export class ClassroomRecordingPlaybackController {
  constructor(private readonly service: ClassroomRecordingService) {}

  @Get(':recordingId/stream')
  @ApiOperation({ summary: 'Phát bản ghi (hỗ trợ Range), xác thực bằng token' })
  stream(
    @Param('recordingId', ParseUUIDPipe) id: string,
    @Query('token') token: string | undefined,
    @Headers('range') range: string | undefined,
    @Res() res: Response,
  ) {
    return this.send(id.toLowerCase(), token, range, res, 'playback');
  }

  @Get(':recordingId/download')
  @ApiOperation({ summary: 'Tải bản ghi MP4, xác thực bằng token' })
  download(
    @Param('recordingId', ParseUUIDPipe) id: string,
    @Query('token') token: string | undefined,
    @Headers('range') range: string | undefined,
    @Res() res: Response,
  ) {
    return this.send(id.toLowerCase(), token, range, res, 'download');
  }

  private async send(
    id: string,
    token: string | undefined,
    rangeHeader: string | undefined,
    res: Response,
    purpose: PlaybackPurpose,
  ) {
    const file = await this.service.openForPlayback(id, token, purpose);
    res.setHeader('Content-Type', 'video/mp4');
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader(
      'Content-Disposition',
      `${purpose === 'download' ? 'attachment' : 'inline'}; filename="${fileName(file.startedAt)}"`,
    );
    const range = parseRange(rangeHeader, file.size);
    if (range === 'invalid') {
      res.status(416).setHeader('Content-Range', `bytes */${file.size}`);
      res.end();
      return;
    }
    const part = range ?? { start: 0, end: file.size - 1 };
    if (range)
      res
        .status(206)
        .setHeader(
          'Content-Range',
          `bytes ${part.start}-${part.end}/${file.size}`,
        );
    else res.status(200);
    res.setHeader('Content-Length', String(part.end - part.start + 1));
    const stream = file.open(part);
    await new Promise<void>((resolve) => {
      stream.on('error', () => {
        res.destroy();
        resolve();
      });
      res.on('close', () => {
        stream.destroy();
        resolve();
      });
      stream.pipe(res);
    });
  }
}
