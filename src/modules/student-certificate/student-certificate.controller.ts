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
import { StudentCertificateService } from './student-certificate.service';
import {
  CreateStudentCertificateDto,
  UpdateStudentCertificateDto,
} from './dto/create-student-certificate.dto';
import { GetStudentCertificateDto } from './dto/get-student-certificate.dto';
import {
  StudentCertificateListResponseDto,
  StudentCertificateResponseDto,
} from './dto/student-certificate.dto';

@ApiTags('Chứng chỉ học viên')
@ApiBearerAuth('access-token')
@Controller('student-certificate')
export class StudentCertificateController {
  constructor(
    private readonly studentCertificateService: StudentCertificateService,
  ) {}

  @Post()
  @Permission('studentCertificate.create')
  @ApiOperation({ summary: 'Tạo Chứng chỉ học viên' })
  @ApiCreatedResponse({ type: StudentCertificateResponseDto })
  create(@Body() dto: CreateStudentCertificateDto, @User() user: JwtPayload) {
    return this.studentCertificateService.create(dto, user);
  }

  @Get()
  @Permission('studentCertificate.read', { portalScoped: true })
  @ApiOperation({ summary: 'Lấy danh sách Chứng chỉ học viên' })
  @ApiOkResponse({ type: StudentCertificateListResponseDto })
  findAll(@Query() query: GetStudentCertificateDto, @User() user: JwtPayload) {
    return this.studentCertificateService.findAll(query, user);
  }

  @Get(':id')
  @Permission('studentCertificate.read')
  @ApiOperation({ summary: 'Lấy chi tiết Chứng chỉ học viên' })
  @ApiOkResponse({ type: StudentCertificateResponseDto })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.studentCertificateService.findOne(id);
  }

  @Patch(':id')
  @Permission('studentCertificate.update')
  @ApiOperation({ summary: 'Cập nhật Chứng chỉ học viên' })
  @ApiOkResponse({ type: StudentCertificateResponseDto })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateStudentCertificateDto,
    @User() user: JwtPayload,
  ) {
    return this.studentCertificateService.update(id, dto, user);
  }

  @Delete(':id')
  @Permission('studentCertificate.delete')
  @ApiOperation({ summary: 'Xóa Chứng chỉ học viên' })
  @ApiOkResponse({ type: StudentCertificateResponseDto })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.studentCertificateService.remove(id);
  }
}
