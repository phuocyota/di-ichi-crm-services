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
import { AuditLogService } from './audit-log.service';
import {
  CreateAuditLogDto,
  UpdateAuditLogDto,
} from './dto/create-audit-log.dto';
import { GetAuditLogDto } from './dto/get-audit-log.dto';
import {
  AuditLogListResponseDto,
  AuditLogResponseDto,
} from './dto/audit-log.dto';

@ApiTags('Nhật ký thay đổi')
@ApiBearerAuth('access-token')
@Controller('audit-log')
export class AuditLogController {
  constructor(private readonly auditLogService: AuditLogService) {}

  @Post()
  @Permission('auditLog.create')
  @ApiOperation({ summary: 'Tạo Nhật ký thay đổi' })
  @ApiCreatedResponse({ type: AuditLogResponseDto })
  create(@Body() dto: CreateAuditLogDto, @User() user: JwtPayload) {
    return this.auditLogService.create(dto, user);
  }

  @Get()
  @Permission('auditLog.read')
  @ApiOperation({ summary: 'Lấy danh sách Nhật ký thay đổi' })
  @ApiOkResponse({ type: AuditLogListResponseDto })
  findAll(@Query() query: GetAuditLogDto) {
    return this.auditLogService.findAll(query);
  }

  @Get(':id')
  @Permission('auditLog.read')
  @ApiOperation({ summary: 'Lấy chi tiết Nhật ký thay đổi' })
  @ApiOkResponse({ type: AuditLogResponseDto })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.auditLogService.findOne(id);
  }

  @Patch(':id')
  @Permission('auditLog.update')
  @ApiOperation({ summary: 'Cập nhật Nhật ký thay đổi' })
  @ApiOkResponse({ type: AuditLogResponseDto })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateAuditLogDto,
    @User() user: JwtPayload,
  ) {
    return this.auditLogService.update(id, dto, user);
  }

  @Delete(':id')
  @Permission('auditLog.delete')
  @ApiOperation({ summary: 'Xóa Nhật ký thay đổi' })
  @ApiOkResponse({ type: AuditLogResponseDto })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.auditLogService.remove(id);
  }
}
