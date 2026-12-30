import { Controller, Get, Param, ParseUUIDPipe, Query } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { User } from 'src/common/decorator/user.decorator';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { Permission } from '../permission/permission.decorator';
import { ShiftReportAdminQueryDto } from './shift-report.dto';
import { ShiftReportService } from './shift-report.service';

/** Admin chỉ xem báo cáo cuối ca đã gửi (CRM). */
@ApiTags('Báo cáo cuối ca')
@ApiBearerAuth('access-token')
@Controller('shift-reports')
@Permission('shiftReport.readBranch')
export class ShiftReportController {
  constructor(private readonly service: ShiftReportService) {}

  @Get()
  @ApiOperation({ summary: 'Danh sách báo cáo cuối ca đã gửi' })
  list(@User() user: JwtPayload, @Query() query: ShiftReportAdminQueryDto) {
    return this.service.listBranch(user, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Chi tiết báo cáo cuối ca đã gửi' })
  findOne(@User() user: JwtPayload, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.findBranch(user, id);
  }
}
