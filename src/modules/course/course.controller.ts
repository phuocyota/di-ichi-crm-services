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
import { CourseService } from './course.service';
import { CreateCourseDto, UpdateCourseDto } from './dto/create-course.dto';
import { GetCourseDto } from './dto/get-course.dto';
import { CourseListResponseDto, CourseResponseDto } from './dto/course.dto';

@ApiTags('Khóa học')
@ApiBearerAuth('access-token')
@Controller('course')
export class CourseController {
  constructor(private readonly courseService: CourseService) {}

  @Post()
  @Permission('course.create')
  @ApiOperation({ summary: 'Tạo Khóa học' })
  @ApiCreatedResponse({ type: CourseResponseDto })
  create(@Body() dto: CreateCourseDto, @User() user: JwtPayload) {
    return this.courseService.create(dto, user);
  }

  @Get()
  @Permission('course.read', { portalScoped: true })
  @ApiOperation({ summary: 'Lấy danh sách Khóa học' })
  @ApiOkResponse({ type: CourseListResponseDto })
  findAll(@Query() query: GetCourseDto, @User() user: JwtPayload) {
    return this.courseService.findAll(query, user);
  }

  @Get(':id')
  @Permission('course.read')
  @ApiOperation({ summary: 'Lấy chi tiết Khóa học' })
  @ApiOkResponse({ type: CourseResponseDto })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.courseService.findOne(id);
  }

  @Patch(':id')
  @Permission('course.update')
  @ApiOperation({ summary: 'Cập nhật Khóa học' })
  @ApiOkResponse({ type: CourseResponseDto })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCourseDto,
    @User() user: JwtPayload,
  ) {
    return this.courseService.update(id, dto, user);
  }

  @Delete(':id')
  @Permission('course.delete')
  @ApiOperation({ summary: 'Xóa Khóa học' })
  @ApiOkResponse({ type: CourseResponseDto })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.courseService.remove(id);
  }
}
