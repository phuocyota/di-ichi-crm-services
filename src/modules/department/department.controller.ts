import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Permission } from 'src/modules/permission/permission.decorator';
import { DepartmentService } from './department.service';
import { GetDepartmentDto } from './dto/get-department.dto';
import {
  DepartmentListResponseDto,
  DepartmentResponseDto,
} from './dto/department.dto';

/**
 * CRM chỉ xem phòng ban. Phòng ban dùng chung mọi chi nhánh và chỉ được thêm/sửa trên HRM
 * (`/work-shifts/branches/:branchId/departments`, vai trò super_hrm).
 */
@ApiTags('Bộ phận')
@ApiBearerAuth('access-token')
@Controller('department')
export class DepartmentController {
  constructor(private readonly departmentService: DepartmentService) {}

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
}
