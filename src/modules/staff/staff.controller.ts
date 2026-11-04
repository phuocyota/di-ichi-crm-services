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
import { StaffService } from './staff.service';
import { CreateStaffDto, UpdateStaffDto } from './dto/create-staff.dto';
import { GetStaffDto } from './dto/get-staff.dto';
import { StaffListResponseDto, StaffResponseDto } from './dto/staff.dto';
import { StaffSummaryResponseDto } from './dto/staff-summary.dto';

@ApiTags('Nhân sự')
@ApiBearerAuth('access-token')
@Controller('staff')
export class StaffController {
  constructor(private readonly staffService: StaffService) {}

  @Post()
  @Permission('staff.create')
  @ApiOperation({ summary: 'Tạo Nhân sự' })
  @ApiCreatedResponse({ type: StaffResponseDto })
  create(@Body() dto: CreateStaffDto, @User() user: JwtPayload) {
    return this.staffService.create(dto, user);
  }

  @Get()
  @Permission('staff.read')
  @ApiOperation({ summary: 'Lấy danh sách Nhân sự' })
  @ApiOkResponse({ type: StaffListResponseDto })
  findAll(@Query() query: GetStaffDto) {
    return this.staffService.findAll(query);
  }

  @Get('summary')
  @Permission('staff.read')
  @ApiOperation({ summary: 'Lấy số liệu tổng quan nhân sự' })
  @ApiOkResponse({ type: StaffSummaryResponseDto })
  getSummary() {
    return this.staffService.getSummary();
  }

  @Get(':id')
  @Permission('staff.read')
  @ApiOperation({ summary: 'Lấy chi tiết Nhân sự' })
  @ApiOkResponse({ type: StaffResponseDto })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.staffService.findOne(id);
  }

  @Patch(':id')
  @Permission('staff.update')
  @ApiOperation({ summary: 'Cập nhật Nhân sự' })
  @ApiOkResponse({ type: StaffResponseDto })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateStaffDto,
    @User() user: JwtPayload,
  ) {
    return this.staffService.update(id, dto, user);
  }

  @Delete(':id')
  @Permission('staff.delete')
  @ApiOperation({ summary: 'Xóa Nhân sự' })
  @ApiOkResponse({ type: StaffResponseDto })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.staffService.remove(id);
  }
}
