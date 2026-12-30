import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { User } from 'src/common/decorator/user.decorator';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { Permission } from '../permission/permission.decorator';
import {
  ShiftReportInputDto,
  ShiftReportPageQueryDto,
  SubmitShiftReportDto,
  UpdateShiftReportDto,
} from './shift-report.dto';
import { ShiftReportService } from './shift-report.service';

/** Nhân viên tự nhập báo cáo cuối ca của chính mình (app Di-Ichi-Employee). */
@ApiTags('Báo cáo cuối ca')
@ApiBearerAuth('access-token')
@Controller('shift-reports/me')
@Permission('shiftReport.submit')
export class ShiftReportSelfController {
  constructor(private readonly service: ShiftReportService) {}

  @Get('options')
  @ApiOperation({ summary: 'Thông tin và danh mục để nhập báo cáo cuối ca' })
  options(@User() user: JwtPayload) {
    return this.service.options(user);
  }

  @Get()
  @ApiOperation({ summary: 'Báo cáo cuối ca của tôi (cả bản nháp)' })
  list(@User() user: JwtPayload, @Query() query: ShiftReportPageQueryDto) {
    return this.service.listMine(user, query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Chi tiết báo cáo cuối ca của tôi' })
  findOne(@User() user: JwtPayload, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.findMine(user, id);
  }

  @Post()
  @ApiOperation({ summary: 'Tạo bản nháp báo cáo cuối ca' })
  create(@User() user: JwtPayload, @Body() dto: ShiftReportInputDto) {
    return this.service.createMine(user, dto);
  }

  @Put(':id')
  @ApiOperation({ summary: 'Sửa bản nháp báo cáo cuối ca' })
  update(
    @User() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateShiftReportDto,
  ) {
    return this.service.updateMine(user, id, dto);
  }

  @Post(':id/submit')
  @ApiOperation({ summary: 'Gửi báo cáo cuối ca (gửi rồi không sửa được)' })
  submit(
    @User() user: JwtPayload,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SubmitShiftReportDto,
  ) {
    return this.service.submitMine(user, id, dto);
  }
}
