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
import { DebtScheduleService } from './debt-schedule.service';
import {
  CreateDebtScheduleDto,
  UpdateDebtScheduleDto,
} from './dto/create-debt-schedule.dto';
import { GetDebtScheduleDto } from './dto/get-debt-schedule.dto';
import {
  DebtScheduleListResponseDto,
  DebtScheduleResponseDto,
} from './dto/debt-schedule.dto';

@ApiTags('Lịch công nợ')
@ApiBearerAuth('access-token')
@Controller('debt-schedule')
export class DebtScheduleController {
  constructor(private readonly debtScheduleService: DebtScheduleService) {}

  @Post()
  @Permission('debtSchedule.create')
  @ApiOperation({ summary: 'Tạo Lịch công nợ' })
  @ApiCreatedResponse({ type: DebtScheduleResponseDto })
  create(@Body() dto: CreateDebtScheduleDto, @User() user: JwtPayload) {
    return this.debtScheduleService.create(dto, user);
  }

  @Get()
  @Permission('debtSchedule.read')
  @ApiOperation({ summary: 'Lấy danh sách Lịch công nợ' })
  @ApiOkResponse({ type: DebtScheduleListResponseDto })
  findAll(@Query() query: GetDebtScheduleDto) {
    return this.debtScheduleService.findAll(query);
  }

  @Get(':id')
  @Permission('debtSchedule.read')
  @ApiOperation({ summary: 'Lấy chi tiết Lịch công nợ' })
  @ApiOkResponse({ type: DebtScheduleResponseDto })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.debtScheduleService.findOne(id);
  }

  @Patch(':id')
  @Permission('debtSchedule.update')
  @ApiOperation({ summary: 'Cập nhật Lịch công nợ' })
  @ApiOkResponse({ type: DebtScheduleResponseDto })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateDebtScheduleDto,
    @User() user: JwtPayload,
  ) {
    return this.debtScheduleService.update(id, dto, user);
  }

  @Delete(':id')
  @Permission('debtSchedule.delete')
  @ApiOperation({ summary: 'Xóa Lịch công nợ' })
  @ApiOkResponse({ type: DebtScheduleResponseDto })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.debtScheduleService.remove(id);
  }
}
