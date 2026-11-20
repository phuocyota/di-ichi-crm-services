import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { User } from 'src/common/decorator/user.decorator';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { Permission } from 'src/modules/permission/permission.decorator';
import { HomeworkSubmissionService } from './homework-submission.service';
import {
  CreateHomeworkSubmissionDto,
  UpdateHomeworkSubmissionDto,
} from './dto/create-homework-submission.dto';
import { GetHomeworkSubmissionDto } from './dto/get-homework-submission.dto';
import {
  HomeworkSubmissionListResponseDto,
  HomeworkSubmissionResponseDto,
} from './dto/homework-submission.dto';

@ApiTags('Bài nộp')
@ApiBearerAuth('access-token')
@Controller('homework-submission')
export class HomeworkSubmissionController {
  constructor(
    private readonly homeworkSubmissionService: HomeworkSubmissionService,
  ) {}

  @Post()
  @Permission('homeworkSubmission.create')
  @ApiOperation({ summary: 'Tạo Bài nộp' })
  @ApiCreatedResponse({ type: HomeworkSubmissionResponseDto })
  create(@Body() dto: CreateHomeworkSubmissionDto, @User() user: JwtPayload) {
    return this.homeworkSubmissionService.create(dto, user);
  }

  @Get()
  @Permission('homeworkSubmission.read', { portalScoped: true })
  @ApiOperation({ summary: 'Lấy danh sách Bài nộp' })
  @ApiOkResponse({ type: HomeworkSubmissionListResponseDto })
  findAll(@Query() query: GetHomeworkSubmissionDto, @User() user: JwtPayload) {
    return this.homeworkSubmissionService.findAll(query, user);
  }

  @Get(':id')
  @Permission('homeworkSubmission.read')
  @ApiOperation({ summary: 'Lấy chi tiết Bài nộp' })
  @ApiOkResponse({ type: HomeworkSubmissionResponseDto })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.homeworkSubmissionService.findOne(id);
  }

  @Patch(':id')
  @Permission('homeworkSubmission.update')
  @ApiOperation({ summary: 'Cập nhật Bài nộp' })
  @ApiOkResponse({ type: HomeworkSubmissionResponseDto })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateHomeworkSubmissionDto,
    @User() user: JwtPayload,
  ) {
    return this.homeworkSubmissionService.update(id, dto, user);
  }

  @Delete(':id')
  @Permission('homeworkSubmission.delete')
  @ApiOperation({ summary: 'Xóa Bài nộp' })
  @ApiOkResponse({ type: HomeworkSubmissionResponseDto })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.homeworkSubmissionService.remove(id);
  }
}
