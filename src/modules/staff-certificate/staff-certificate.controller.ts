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
import { StaffCertificateService } from './staff-certificate.service';
import {
  CreateStaffCertificateDto,
  UpdateStaffCertificateDto,
} from './dto/create-staff-certificate.dto';
import { GetStaffCertificateDto } from './dto/get-staff-certificate.dto';
import {
  StaffCertificateListResponseDto,
  StaffCertificateResponseDto,
} from './dto/staff-certificate.dto';

@ApiTags('Chứng chỉ nhân sự')
@ApiBearerAuth('access-token')
@Controller('staff-certificate')
export class StaffCertificateController {
  constructor(
    private readonly staffCertificateService: StaffCertificateService,
  ) {}

  @Post()
  @Permission('staffCertificate.create')
  @ApiOperation({ summary: 'Tạo Chứng chỉ nhân sự' })
  @ApiCreatedResponse({ type: StaffCertificateResponseDto })
  create(@Body() dto: CreateStaffCertificateDto, @User() user: JwtPayload) {
    return this.staffCertificateService.create(dto, user);
  }

  @Get()
  @Permission('staffCertificate.read')
  @ApiOperation({ summary: 'Lấy danh sách Chứng chỉ nhân sự' })
  @ApiOkResponse({ type: StaffCertificateListResponseDto })
  findAll(@Query() query: GetStaffCertificateDto) {
    return this.staffCertificateService.findAll(query);
  }

  @Get(':id')
  @Permission('staffCertificate.read')
  @ApiOperation({ summary: 'Lấy chi tiết Chứng chỉ nhân sự' })
  @ApiOkResponse({ type: StaffCertificateResponseDto })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.staffCertificateService.findOne(id);
  }

  @Patch(':id')
  @Permission('staffCertificate.update')
  @ApiOperation({ summary: 'Cập nhật Chứng chỉ nhân sự' })
  @ApiOkResponse({ type: StaffCertificateResponseDto })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateStaffCertificateDto,
    @User() user: JwtPayload,
  ) {
    return this.staffCertificateService.update(id, dto, user);
  }

  @Delete(':id')
  @Permission('staffCertificate.delete')
  @ApiOperation({ summary: 'Xóa Chứng chỉ nhân sự' })
  @ApiOkResponse({ type: StaffCertificateResponseDto })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.staffCertificateService.remove(id);
  }
}
