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
import { HomeworkService } from './homework.service';
import {
  CreateHomeworkDto,
  UpdateHomeworkDto,
} from './dto/create-homework.dto';
import { GetHomeworkDto } from './dto/get-homework.dto';
import {
  HomeworkListResponseDto,
  HomeworkResponseDto,
} from './dto/homework.dto';

@ApiTags('Bài tập')
@ApiBearerAuth('access-token')
@Controller('homework')
export class HomeworkController {
  constructor(private readonly homeworkService: HomeworkService) {}

  @Post()
  @Permission('homework.create')
  @ApiOperation({ summary: 'Tạo Bài tập' })
  @ApiCreatedResponse({ type: HomeworkResponseDto })
  create(@Body() dto: CreateHomeworkDto, @User() user: JwtPayload) {
    return this.homeworkService.create(dto, user);
  }

  @Get()
  @Permission('homework.read', { portalScoped: true })
  @ApiOperation({ summary: 'Lấy danh sách Bài tập' })
  @ApiOkResponse({ type: HomeworkListResponseDto })
  findAll(@Query() query: GetHomeworkDto, @User() user: JwtPayload) {
    return this.homeworkService.findAll(query, user);
  }

  @Get(':id')
  @Permission('homework.read')
  @ApiOperation({ summary: 'Lấy chi tiết Bài tập' })
  @ApiOkResponse({ type: HomeworkResponseDto })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.homeworkService.findOne(id);
  }

  @Patch(':id')
  @Permission('homework.update')
  @ApiOperation({ summary: 'Cập nhật Bài tập' })
  @ApiOkResponse({ type: HomeworkResponseDto })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateHomeworkDto,
    @User() user: JwtPayload,
  ) {
    return this.homeworkService.update(id, dto, user);
  }

  @Delete(':id')
  @Permission('homework.delete')
  @ApiOperation({ summary: 'Xóa Bài tập' })
  @ApiOkResponse({ type: HomeworkResponseDto })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.homeworkService.remove(id);
  }
}
