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
import { ClassStaffService } from './class-staff.service';
import {
  CreateClassStaffDto,
  UpdateClassStaffDto,
} from './dto/create-class-staff.dto';
import { GetClassStaffDto } from './dto/get-class-staff.dto';
import {
  ClassStaffListResponseDto,
  ClassStaffResponseDto,
} from './dto/class-staff.dto';

@ApiTags('Phân công nhân sự lớp')
@ApiBearerAuth('access-token')
@Controller('class-staff')
export class ClassStaffController {
  constructor(private readonly classStaffService: ClassStaffService) {}

  @Post()
  @Permission('classStaff.create')
  @ApiOperation({ summary: 'Tạo Phân công nhân sự lớp' })
  @ApiCreatedResponse({ type: ClassStaffResponseDto })
  create(@Body() dto: CreateClassStaffDto, @User() user: JwtPayload) {
    return this.classStaffService.create(dto, user);
  }

  @Get()
  @Permission('classStaff.read', { teacherSelfRead: true })
  @ApiOperation({ summary: 'Lấy danh sách Phân công nhân sự lớp' })
  @ApiOkResponse({ type: ClassStaffListResponseDto })
  findAll(@Query() query: GetClassStaffDto) {
    return this.classStaffService.findAll(query);
  }

  @Get(':id')
  @Permission('classStaff.read')
  @ApiOperation({ summary: 'Lấy chi tiết Phân công nhân sự lớp' })
  @ApiOkResponse({ type: ClassStaffResponseDto })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.classStaffService.findOne(id);
  }

  @Patch(':id')
  @Permission('classStaff.update')
  @ApiOperation({ summary: 'Cập nhật Phân công nhân sự lớp' })
  @ApiOkResponse({ type: ClassStaffResponseDto })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateClassStaffDto,
    @User() user: JwtPayload,
  ) {
    return this.classStaffService.update(id, dto, user);
  }

  @Delete(':id')
  @Permission('classStaff.delete')
  @ApiOperation({ summary: 'Xóa Phân công nhân sự lớp' })
  @ApiOkResponse({ type: ClassStaffResponseDto })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.classStaffService.remove(id);
  }
}
