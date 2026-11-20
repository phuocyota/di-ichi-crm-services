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
import { ScheduleService } from './schedule.service';
import {
  CreateScheduleDto,
  UpdateScheduleDto,
} from './dto/create-schedule.dto';
import { GetScheduleDto } from './dto/get-schedule.dto';
import {
  ScheduleListResponseDto,
  ScheduleResponseDto,
} from './dto/schedule.dto';
import { ScheduleSummaryQueryDto } from './dto/schedule-summary-query.dto';
import { ScheduleSummaryResponseDto } from './dto/schedule-summary.dto';

@ApiTags('Buổi học')
@ApiBearerAuth('access-token')
@Controller('schedule')
export class ScheduleController {
  constructor(private readonly scheduleService: ScheduleService) {}

  @Post()
  @Permission('schedule.create')
  @ApiOperation({ summary: 'Tạo Buổi học' })
  @ApiCreatedResponse({ type: ScheduleResponseDto })
  create(@Body() dto: CreateScheduleDto, @User() user: JwtPayload) {
    return this.scheduleService.create(dto, user);
  }

  @Get()
  @Permission('schedule.read', { portalScoped: true })
  @ApiOperation({ summary: 'Lấy danh sách Buổi học' })
  @ApiOkResponse({ type: ScheduleListResponseDto })
  findAll(@Query() query: GetScheduleDto, @User() user: JwtPayload) {
    return this.scheduleService.findAll(query, user);
  }

  @Get('summary')
  @Permission('schedule.read')
  @ApiOperation({ summary: 'Lấy lịch và số liệu theo khoảng thời gian' })
  @ApiOkResponse({ type: ScheduleSummaryResponseDto })
  getSummary(@Query() query: ScheduleSummaryQueryDto) {
    return this.scheduleService.getSummary(query);
  }

  @Get(':id')
  @Permission('schedule.read')
  @ApiOperation({ summary: 'Lấy chi tiết Buổi học' })
  @ApiOkResponse({ type: ScheduleResponseDto })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.scheduleService.findOne(id);
  }

  @Patch(':id')
  @Permission('schedule.update')
  @ApiOperation({ summary: 'Cập nhật Buổi học' })
  @ApiOkResponse({ type: ScheduleResponseDto })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateScheduleDto,
    @User() user: JwtPayload,
  ) {
    return this.scheduleService.update(id, dto, user);
  }

  @Delete(':id')
  @Permission('schedule.delete')
  @ApiOperation({ summary: 'Xóa Buổi học' })
  @ApiOkResponse({ type: ScheduleResponseDto })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.scheduleService.remove(id);
  }
}
