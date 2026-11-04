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
import { ClassWeeklyScheduleService } from './class-weekly-schedule.service';
import {
  CreateClassWeeklyScheduleDto,
  UpdateClassWeeklyScheduleDto,
} from './dto/create-class-weekly-schedule.dto';
import { GetClassWeeklyScheduleDto } from './dto/get-class-weekly-schedule.dto';
import {
  ClassWeeklyScheduleListResponseDto,
  ClassWeeklyScheduleResponseDto,
} from './dto/class-weekly-schedule.dto';

@ApiTags('Lịch học hàng tuần')
@ApiBearerAuth('access-token')
@Controller('class-weekly-schedule')
export class ClassWeeklyScheduleController {
  constructor(
    private readonly classWeeklyScheduleService: ClassWeeklyScheduleService,
  ) {}

  @Post()
  @Permission('classWeeklySchedule.create')
  @ApiOperation({ summary: 'Tạo Lịch học hàng tuần' })
  @ApiCreatedResponse({ type: ClassWeeklyScheduleResponseDto })
  create(@Body() dto: CreateClassWeeklyScheduleDto, @User() user: JwtPayload) {
    return this.classWeeklyScheduleService.create(dto, user);
  }

  @Get()
  @Permission('classWeeklySchedule.read')
  @ApiOperation({ summary: 'Lấy danh sách Lịch học hàng tuần' })
  @ApiOkResponse({ type: ClassWeeklyScheduleListResponseDto })
  findAll(@Query() query: GetClassWeeklyScheduleDto) {
    return this.classWeeklyScheduleService.findAll(query);
  }

  @Get(':id')
  @Permission('classWeeklySchedule.read')
  @ApiOperation({ summary: 'Lấy chi tiết Lịch học hàng tuần' })
  @ApiOkResponse({ type: ClassWeeklyScheduleResponseDto })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.classWeeklyScheduleService.findOne(id);
  }

  @Patch(':id')
  @Permission('classWeeklySchedule.update')
  @ApiOperation({ summary: 'Cập nhật Lịch học hàng tuần' })
  @ApiOkResponse({ type: ClassWeeklyScheduleResponseDto })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateClassWeeklyScheduleDto,
    @User() user: JwtPayload,
  ) {
    return this.classWeeklyScheduleService.update(id, dto, user);
  }

  @Delete(':id')
  @Permission('classWeeklySchedule.delete')
  @ApiOperation({ summary: 'Xóa Lịch học hàng tuần' })
  @ApiOkResponse({ type: ClassWeeklyScheduleResponseDto })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.classWeeklyScheduleService.remove(id);
  }
}
