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
import { StudentGuardianService } from './student-guardian.service';
import {
  CreateStudentGuardianDto,
  UpdateStudentGuardianDto,
} from './dto/create-student-guardian.dto';
import { GetStudentGuardianDto } from './dto/get-student-guardian.dto';
import {
  StudentGuardianListResponseDto,
  StudentGuardianResponseDto,
} from './dto/student-guardian.dto';
import { StudentGuardianSummaryResponseDto } from './dto/student-guardian-summary.dto';

@ApiTags('Người giám hộ')
@ApiBearerAuth('access-token')
@Controller('student-guardian')
export class StudentGuardianController {
  constructor(
    private readonly studentGuardianService: StudentGuardianService,
  ) {}

  @Post()
  @Permission('studentGuardian.create')
  @ApiOperation({ summary: 'Tạo Người giám hộ' })
  @ApiCreatedResponse({ type: StudentGuardianResponseDto })
  create(@Body() dto: CreateStudentGuardianDto, @User() user: JwtPayload) {
    return this.studentGuardianService.create(dto, user);
  }

  @Get()
  @Permission('studentGuardian.read')
  @ApiOperation({ summary: 'Lấy danh sách Người giám hộ' })
  @ApiOkResponse({ type: StudentGuardianListResponseDto })
  findAll(@Query() query: GetStudentGuardianDto) {
    return this.studentGuardianService.findAll(query);
  }

  @Get('summary')
  @Permission('studentGuardian.read')
  @ApiOperation({ summary: 'Lấy số liệu tổng quan người giám hộ' })
  @ApiOkResponse({ type: StudentGuardianSummaryResponseDto })
  getSummary() {
    return this.studentGuardianService.getSummary();
  }

  @Get(':id')
  @Permission('studentGuardian.read')
  @ApiOperation({ summary: 'Lấy chi tiết Người giám hộ' })
  @ApiOkResponse({ type: StudentGuardianResponseDto })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.studentGuardianService.findOne(id);
  }

  @Patch(':id')
  @Permission('studentGuardian.update')
  @ApiOperation({ summary: 'Cập nhật Người giám hộ' })
  @ApiOkResponse({ type: StudentGuardianResponseDto })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateStudentGuardianDto,
    @User() user: JwtPayload,
  ) {
    return this.studentGuardianService.update(id, dto, user);
  }

  @Delete(':id')
  @Permission('studentGuardian.delete')
  @ApiOperation({ summary: 'Xóa Người giám hộ' })
  @ApiOkResponse({ type: StudentGuardianResponseDto })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.studentGuardianService.remove(id);
  }
}
