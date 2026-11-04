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
import { AttendanceRecordService } from './attendance-record.service';
import {
  CreateAttendanceRecordDto,
  UpdateAttendanceRecordDto,
} from './dto/create-attendance-record.dto';
import { GetAttendanceRecordDto } from './dto/get-attendance-record.dto';
import {
  AttendanceRecordListResponseDto,
  AttendanceRecordResponseDto,
} from './dto/attendance-record.dto';

@ApiTags('Ghi nhận có mặt')
@ApiBearerAuth('access-token')
@Controller('attendance-record')
export class AttendanceRecordController {
  constructor(
    private readonly attendanceRecordService: AttendanceRecordService,
  ) {}

  @Post()
  @Permission('attendanceRecord.create')
  @ApiOperation({ summary: 'Tạo Ghi nhận có mặt' })
  @ApiCreatedResponse({ type: AttendanceRecordResponseDto })
  create(@Body() dto: CreateAttendanceRecordDto, @User() user: JwtPayload) {
    return this.attendanceRecordService.create(dto, user);
  }

  @Get()
  @Permission('attendanceRecord.read')
  @ApiOperation({ summary: 'Lấy danh sách Ghi nhận có mặt' })
  @ApiOkResponse({ type: AttendanceRecordListResponseDto })
  findAll(@Query() query: GetAttendanceRecordDto) {
    return this.attendanceRecordService.findAll(query);
  }

  @Get(':id')
  @Permission('attendanceRecord.read')
  @ApiOperation({ summary: 'Lấy chi tiết Ghi nhận có mặt' })
  @ApiOkResponse({ type: AttendanceRecordResponseDto })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.attendanceRecordService.findOne(id);
  }

  @Patch(':id')
  @Permission('attendanceRecord.update')
  @ApiOperation({ summary: 'Cập nhật Ghi nhận có mặt' })
  @ApiOkResponse({ type: AttendanceRecordResponseDto })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateAttendanceRecordDto,
    @User() user: JwtPayload,
  ) {
    return this.attendanceRecordService.update(id, dto, user);
  }

  @Delete(':id')
  @Permission('attendanceRecord.delete')
  @ApiOperation({ summary: 'Xóa Ghi nhận có mặt' })
  @ApiOkResponse({ type: AttendanceRecordResponseDto })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.attendanceRecordService.remove(id);
  }
}
