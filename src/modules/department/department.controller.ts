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
import { DepartmentService } from './department.service';
import {
  CreateDepartmentDto,
  UpdateDepartmentDto,
} from './dto/create-department.dto';
import { GetDepartmentDto } from './dto/get-department.dto';
import {
  DepartmentListResponseDto,
  DepartmentResponseDto,
} from './dto/department.dto';

@ApiTags('Bộ phận')
@ApiBearerAuth('access-token')
@Controller('department')
export class DepartmentController {
  constructor(private readonly departmentService: DepartmentService) {}

  @Post()
  @Permission('department.create')
  @ApiOperation({ summary: 'Tạo Bộ phận' })
  @ApiCreatedResponse({ type: DepartmentResponseDto })
  create(@Body() dto: CreateDepartmentDto, @User() user: JwtPayload) {
    return this.departmentService.create(dto, user);
  }

  @Get()
  @Permission('department.read')
  @ApiOperation({ summary: 'Lấy danh sách Bộ phận' })
  @ApiOkResponse({ type: DepartmentListResponseDto })
  findAll(@Query() query: GetDepartmentDto) {
    return this.departmentService.findAll(query);
  }

  @Get(':id')
  @Permission('department.read')
  @ApiOperation({ summary: 'Lấy chi tiết Bộ phận' })
  @ApiOkResponse({ type: DepartmentResponseDto })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.departmentService.findOne(id);
  }

  @Patch(':id')
  @Permission('department.update')
  @ApiOperation({ summary: 'Cập nhật Bộ phận' })
  @ApiOkResponse({ type: DepartmentResponseDto })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateDepartmentDto,
    @User() user: JwtPayload,
  ) {
    return this.departmentService.update(id, dto, user);
  }

  @Delete(':id')
  @Permission('department.delete')
  @ApiOperation({ summary: 'Xóa Bộ phận' })
  @ApiOkResponse({ type: DepartmentResponseDto })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.departmentService.remove(id);
  }
}
