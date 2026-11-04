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
import { StudentStatusHistoryService } from './student-status-history.service';
import {
  CreateStudentStatusHistoryDto,
  UpdateStudentStatusHistoryDto,
} from './dto/create-student-status-history.dto';
import { GetStudentStatusHistoryDto } from './dto/get-student-status-history.dto';
import {
  StudentStatusHistoryListResponseDto,
  StudentStatusHistoryResponseDto,
} from './dto/student-status-history.dto';

@ApiTags('Lịch sử trạng thái học viên')
@ApiBearerAuth('access-token')
@Controller('student-status-history')
export class StudentStatusHistoryController {
  constructor(
    private readonly studentStatusHistoryService: StudentStatusHistoryService,
  ) {}

  @Post()
  @Permission('studentStatusHistory.create')
  @ApiOperation({ summary: 'Tạo Lịch sử trạng thái học viên' })
  @ApiCreatedResponse({ type: StudentStatusHistoryResponseDto })
  create(@Body() dto: CreateStudentStatusHistoryDto, @User() user: JwtPayload) {
    return this.studentStatusHistoryService.create(dto, user);
  }

  @Get()
  @Permission('studentStatusHistory.read')
  @ApiOperation({ summary: 'Lấy danh sách Lịch sử trạng thái học viên' })
  @ApiOkResponse({ type: StudentStatusHistoryListResponseDto })
  findAll(@Query() query: GetStudentStatusHistoryDto) {
    return this.studentStatusHistoryService.findAll(query);
  }

  @Get(':id')
  @Permission('studentStatusHistory.read')
  @ApiOperation({ summary: 'Lấy chi tiết Lịch sử trạng thái học viên' })
  @ApiOkResponse({ type: StudentStatusHistoryResponseDto })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.studentStatusHistoryService.findOne(id);
  }

  @Patch(':id')
  @Permission('studentStatusHistory.update')
  @ApiOperation({ summary: 'Cập nhật Lịch sử trạng thái học viên' })
  @ApiOkResponse({ type: StudentStatusHistoryResponseDto })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateStudentStatusHistoryDto,
    @User() user: JwtPayload,
  ) {
    return this.studentStatusHistoryService.update(id, dto, user);
  }

  @Delete(':id')
  @Permission('studentStatusHistory.delete')
  @ApiOperation({ summary: 'Xóa Lịch sử trạng thái học viên' })
  @ApiOkResponse({ type: StudentStatusHistoryResponseDto })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.studentStatusHistoryService.remove(id);
  }
}
