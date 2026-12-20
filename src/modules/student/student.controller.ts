import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
  UseGuards,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { User } from 'src/common/decorator/user.decorator';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { Permission } from 'src/modules/permission/permission.decorator';
import { Roles } from 'src/common/decorator/roles.decorator';
import { RolesGuard } from 'src/common/guard/roles.guard';
import { UserType } from 'src/common/enum/user-type.enum';
import {
  AssignStudentSaleDto,
  StudentSaleOptionsQueryDto,
} from './dto/assign-student-sale.dto';
import { StudentOperationsService } from './student-operations.service';
import { StudentProfileService } from './student-profile.service';
import {
  StudentProfileQueryDto,
  StudentStatusActionDto,
  TransferStudentClassDto,
  TransferStudentBranchDto,
  ExtendStudentEnrollmentDto,
} from './dto/student-operations.dto';
import { StudentService } from './student.service';
import { CreateStudentDto, UpdateStudentDto } from './dto/create-student.dto';
import { GetStudentDto } from './dto/get-student.dto';
import { StudentListResponseDto, StudentResponseDto } from './dto/student.dto';
import { StudentSummaryResponseDto } from './dto/student-summary.dto';
import { StudentImportService } from '../student-import/student-import.service';
import { ImportStudentResponseDto } from '../student-import/dto/import-student.dto';
import {
  CreateStudentAccountDto,
  StudentAccountResponseDto,
} from './dto/create-student-account.dto';

@ApiTags('Học viên')
@ApiBearerAuth('access-token')
@Controller('student')
export class StudentController {
  constructor(
    private readonly studentService: StudentService,
    private readonly studentOperations: StudentOperationsService,
    private readonly studentProfile: StudentProfileService,
    private readonly studentImportService: StudentImportService,
  ) {}

  @Post()
  @Permission('student.create')
  @ApiOperation({
    summary: 'Tạo Học viên',
    description:
      'Bắt buộc nhập email để tạo đồng thời học viên và tài khoản đăng nhập có role học sinh. Mật khẩu ban đầu là 123456.',
  })
  @ApiCreatedResponse({ type: StudentResponseDto })
  create(@Body() dto: CreateStudentDto, @User() user: JwtPayload) {
    return this.studentService.create(dto, user);
  }

  @Post('import')
  @Permission('student.create')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
    }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: {
          type: 'string',
          format: 'binary',
        },
      },
    },
  })
  @ApiOperation({ summary: 'Import học viên từ file Excel (.xlsx)' })
  @ApiOkResponse({ type: ImportStudentResponseDto })
  import(
    @UploadedFile() file: { buffer: Buffer; mimetype: string; size: number },
    @User() user: JwtPayload,
  ): Promise<ImportStudentResponseDto> {
    if (!file) {
      throw new BadRequestException('Thiếu file upload');
    }
    if (
      file.mimetype !==
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    ) {
      throw new BadRequestException(
        'File phải có định dạng .xlsx (application/vnd.openxmlformats-officedocument.spreadsheetml.sheet)',
      );
    }
    return this.studentImportService.import(file.buffer, user);
  }

  @Get()
  @Permission('student.read', { portalScoped: true })
  @ApiOperation({ summary: 'Lấy danh sách Học viên' })
  @ApiOkResponse({ type: StudentListResponseDto })
  findAll(@Query() query: GetStudentDto, @User() user: JwtPayload) {
    return this.studentService.findAll(query, user);
  }

  @Get('summary')
  @Permission('student.read')
  @ApiOperation({ summary: 'Lấy số liệu tổng quan học viên' })
  @ApiOkResponse({ type: StudentSummaryResponseDto })
  getSummary(@User() user: JwtPayload) {
    return this.studentService.getSummary(user);
  }

  @Get('sale-options')
  @Permission('student.read')
  @Roles(UserType.ADMIN, UserType.SUPER_ADMIN)
  @UseGuards(RolesGuard)
  @ApiOperation({ summary: 'Danh sách Sale hoạt động theo cơ sở' })
  getSaleOptions(@Query() query: StudentSaleOptionsQueryDto) {
    return this.studentService.getSaleOptions(query.branchId);
  }

  @Patch(':id/sale')
  @Permission('student.update')
  @Roles(UserType.ADMIN, UserType.SUPER_ADMIN)
  @UseGuards(RolesGuard)
  @ApiOperation({
    summary: 'Gán, chuyển hoặc bỏ Sale phụ trách học viên/ứng viên',
  })
  @ApiOkResponse({ type: StudentResponseDto })
  assignSale(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AssignStudentSaleDto,
    @User() user: JwtPayload,
  ) {
    return this.studentService.assignSale(id, dto.saleUserId, user);
  }

  @Get(':id/profile')
  @Permission('student.read')
  @Roles(UserType.ADMIN, UserType.SUPER_ADMIN)
  @UseGuards(RolesGuard)
  @ApiOperation({ summary: 'Hồ sơ học viên theo section, có phân trang' })
  getProfile(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: StudentProfileQueryDto,
    @User() user: JwtPayload,
  ) {
    return this.studentProfile.getProfile(id, query, user);
  }

  @Post(':id/account')
  @Permission('student.update')
  @Roles(UserType.ADMIN, UserType.SUPER_ADMIN)
  @UseGuards(RolesGuard)
  @ApiOperation({
    summary: 'Tạo tài khoản đăng nhập cho học viên cũ chưa có user',
    description:
      'Nhập email để tạo user role học sinh, mật khẩu ban đầu 123456. Không đổi mật khẩu hay tạo lại nếu học viên đã có user.',
  })
  @ApiCreatedResponse({ type: StudentAccountResponseDto })
  createAccount(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateStudentAccountDto,
    @User() user: JwtPayload,
  ) {
    return this.studentService.createAccount(id, dto.email, user);
  }

  @Post(':id/transfer-branch')
  @Permission('student.update')
  @Roles(UserType.SUPER_ADMIN)
  @UseGuards(RolesGuard)
  @ApiOperation({
    summary: 'Super admin chuyển ứng viên sang chi nhánh khác (kèm phụ huynh)',
    description:
      'Dùng để đưa ứng viên từ chi nhánh "Hệ thống" về chi nhánh thật. Chỉ áp dụng cho ứng viên chưa có dữ liệu nào khác ngoài phụ huynh.',
  })
  transferBranch(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: TransferStudentBranchDto,
    @User() user: JwtPayload,
  ) {
    return this.studentService.transferBranch(id, dto, user);
  }

  @Post(':id/transfer-class')
  @Permission('student.update')
  @Roles(UserType.ADMIN, UserType.SUPER_ADMIN)
  @UseGuards(RolesGuard)
  @ApiOperation({ summary: 'Nghiệp vụ học viên: transfer-class' })
  transferClass(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: TransferStudentClassDto,
    @User() user: JwtPayload,
  ) {
    return this.studentOperations.transfer(id, dto, user);
  }

  @Post(':id/reserve')
  @Permission('student.update')
  @Roles(UserType.ADMIN, UserType.SUPER_ADMIN)
  @UseGuards(RolesGuard)
  @ApiOperation({ summary: 'Nghiệp vụ học viên: reserve' })
  reserve(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: StudentStatusActionDto,
    @User() user: JwtPayload,
  ) {
    return this.studentOperations.changeStatus(id, 'reserve', dto, user);
  }

  @Post(':id/stop')
  @Permission('student.update')
  @Roles(UserType.ADMIN, UserType.SUPER_ADMIN)
  @UseGuards(RolesGuard)
  @ApiOperation({ summary: 'Nghiệp vụ học viên: stop' })
  stop(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: StudentStatusActionDto,
    @User() user: JwtPayload,
  ) {
    return this.studentOperations.changeStatus(id, 'stop', dto, user);
  }

  @Post(':id/extend-enrollment')
  @Permission('student.update')
  @Roles(UserType.ADMIN, UserType.SUPER_ADMIN)
  @UseGuards(RolesGuard)
  @ApiOperation({ summary: 'Nghiệp vụ học viên: extend-enrollment' })
  extendEnrollment(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ExtendStudentEnrollmentDto,
    @User() user: JwtPayload,
  ) {
    return this.studentOperations.extend(id, dto, user);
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
