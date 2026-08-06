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
import { Permission } from 'src/crm/permission.decorator';
import { StudentService } from './student.service';
import { CreateStudentDto, UpdateStudentDto } from './dto/create-student.dto';
import { GetStudentDto } from './dto/get-student.dto';
import { StudentListResponseDto, StudentResponseDto } from './dto/student.dto';
import { StudentSummaryResponseDto } from './dto/student-summary.dto';

@ApiTags('Học viên')
@ApiBearerAuth('access-token')
@Controller('student')
export class StudentController {
  constructor(private readonly studentService: StudentService) {}

  @Post()
  @Permission('student.create')
  @ApiOperation({ summary: 'Tạo Học viên' })
  @ApiCreatedResponse({ type: StudentResponseDto })
  create(@Body() dto: CreateStudentDto, @User() user: JwtPayload) {
    return this.studentService.create(dto, user);
  }

  @Get()
  @Permission('student.read')
  @ApiOperation({ summary: 'Lấy danh sách Học viên' })
  @ApiOkResponse({ type: StudentListResponseDto })
  findAll(@Query() query: GetStudentDto) {
    return this.studentService.findAll(query);
  }

  @Get('summary')
  @Permission('student.read')
  @ApiOperation({ summary: 'Lấy số liệu tổng quan học viên' })
  @ApiOkResponse({ type: StudentSummaryResponseDto })
  getSummary() {
    return this.studentService.getSummary();
  }

  @Get(':id')
  @Permission('student.read')
  @ApiOperation({ summary: 'Lấy chi tiết Học viên' })
  @ApiOkResponse({ type: StudentResponseDto })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.studentService.findOne(id);
  }

  @Patch(':id')
  @Permission('student.update')
  @ApiOperation({ summary: 'Cập nhật Học viên' })
  @ApiOkResponse({ type: StudentResponseDto })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateStudentDto,
    @User() user: JwtPayload,
  ) {
    return this.studentService.update(id, dto, user);
  }

  @Delete(':id')
  @Permission('student.delete')
  @ApiOperation({ summary: 'Xóa Học viên' })
  @ApiOkResponse({ type: StudentResponseDto })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.studentService.remove(id);
  }
}
