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
import { ClassService } from './class.service';
import {
  CreateClassDto,
  UpdateClassDto,
  ConvertClassPlanDto,
  QuickClassTeacherDto,
} from './dto/create-class.dto';
import { GetClassDto } from './dto/get-class.dto';
import { ClassListResponseDto, ClassResponseDto } from './dto/class.dto';
import { ClassSummaryResponseDto } from './dto/class-summary.dto';

@ApiTags('Lớp học')
@ApiBearerAuth('access-token')
@Controller('class')
export class ClassController {
  constructor(private readonly classService: ClassService) {}

  @Post()
  @Permission('class.create')
  @ApiOperation({ summary: 'Tạo Lớp học' })
  @ApiCreatedResponse({ type: ClassResponseDto })
  create(@Body() dto: CreateClassDto, @User() user: JwtPayload) {
    return this.classService.create(dto, user);
  }

  @Get()
  @Permission('class.read', { portalScoped: true })
  @ApiOperation({ summary: 'Lấy danh sách Lớp học' })
  @ApiOkResponse({ type: ClassListResponseDto })
  findAll(@Query() query: GetClassDto, @User() user: JwtPayload) {
    return this.classService.findAll(query, user);
  }

  @Get('summary')
  @Permission('class.read')
  @ApiOperation({ summary: 'Lấy số liệu tổng quan lớp học' })
  @ApiOkResponse({ type: ClassSummaryResponseDto })
  getSummary() {
    return this.classService.getSummary();
  }

  @Get(':id')
  @Permission('class.read')
  @ApiOperation({ summary: 'Lấy chi tiết Lớp học' })
  @ApiOkResponse({ type: ClassResponseDto })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.classService.findOne(id);
  }
  @Get(':id/planned-schedules/preview')
  @Permission('class.read')
  previewPlan(
    @Param('id', ParseUUIDPipe) id: string,
    @User() user: JwtPayload,
  ) {
    return this.classService.previewPlan(id, user);
  }
  @Post(':id/planned-schedules/convert')
  @Permission('schedule.create')
  convertPlan(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ConvertClassPlanDto,
    @User() user: JwtPayload,
  ) {
    return this.classService.convertPlan(id, dto, user);
  }
  @Post(':id/teachers/quick-create')
  @Permission('staff.create')
  createTeacher(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: QuickClassTeacherDto,
    @User() user: JwtPayload,
  ) {
    return this.classService.createTeacher(id, dto, user);
  }

  @Patch(':id')
  @Permission('class.update')
  @ApiOperation({ summary: 'Cập nhật Lớp học' })
  @ApiOkResponse({ type: ClassResponseDto })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateClassDto,
    @User() user: JwtPayload,
  ) {
    return this.classService.update(id, dto, user);
  }

  @Delete(':id')
  @Permission('class.delete')
  @ApiOperation({ summary: 'Xóa Lớp học' })
  @ApiOkResponse({ type: ClassResponseDto })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.classService.remove(id);
  }
}
