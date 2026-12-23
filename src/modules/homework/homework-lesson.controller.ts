import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { User } from 'src/common/decorator/user.decorator';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { HomeworkLessonService } from './homework-lesson.service';
import {
  AssignHomeworkLessonDto,
  HomeworkLessonAnswerDto,
} from './homework-lesson.dto';
@ApiTags('Bài tập từ giáo án')
@ApiBearerAuth('access-token')
@Controller('portal/homework')
export class HomeworkLessonController {
  constructor(private readonly service: HomeworkLessonService) {}
  @Post('lesson-plans')
  @ApiOperation({ summary: 'Giao giáo án làm bài tập về nhà' })
  assign(@User() user: JwtPayload, @Body() dto: AssignHomeworkLessonDto) {
    return this.service.assign(user, dto);
  }
  @Get(':id/lesson')
  @ApiOperation({ summary: 'Mở nội dung giáo án đã giao' })
  get(@User() user: JwtPayload, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.get(user, id);
  }
  @Post(':id/lesson/open')
  @ApiOperation({ summary: 'Ghi nhận học viên đã mở bài' })
  open(@User() user: JwtPayload, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.open(user, id);
  }
  @Post(':id/lesson/answers')
  @ApiOperation({ summary: 'Lưu đáp án và tự chấm' })
  answer(
    @User() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: HomeworkLessonAnswerDto,
  ) {
    return this.service.answer(user, id, dto);
  }
  @Get(':id/lesson/report')
  @ApiOperation({ summary: 'Báo cáo chuẩn bị bài trước buổi học' })
  report(@User() user: JwtPayload, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.report(user, id);
  }
  @Get(':id/lesson/students/:studentId')
  @ApiOperation({ summary: 'Giáo viên xem bài làm của một học viên' })
  studentWork(
    @User() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('studentId', ParseUUIDPipe) studentId: string,
  ) {
    return this.service.studentWork(user, id, studentId);
  }
}
