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
import { ConvertPotentialCandidateDto } from './dto/convert-potential-candidate.dto';
import { CreatePotentialCandidateDto } from './dto/create-potential-candidate.dto';
import { GetPotentialCandidateDto } from './dto/get-potential-candidate.dto';
import { GetPotentialCandidateOptionsDto } from './dto/get-potential-candidate-options.dto';
import { UpdatePotentialCandidateDto } from './dto/update-potential-candidate.dto';
import {
  PotentialCandidateListResponseDto,
  PotentialCandidateOptionDto,
  PotentialCandidateResponseDto,
} from './dto/potential-candidate.dto';
import { PotentialCandidateSummaryResponseDto } from './dto/potential-candidate-summary.dto';
import { PotentialCandidateService } from './potential-candidate.service';
import {
  POTENTIAL_CANDIDATE_CREATE_PERMISSION,
  POTENTIAL_CANDIDATE_DELETE_PERMISSION,
  POTENTIAL_CANDIDATE_UPDATE_PERMISSION,
} from './potential-candidate.permissions';

@ApiTags('Ứng viên tiềm năng')
@ApiBearerAuth('access-token')
@Controller('potential-candidates')
export class PotentialCandidateController {
  constructor(
    private readonly potentialCandidateService: PotentialCandidateService,
  ) {}

  @Get('options')
  @Permission('student.read')
  @ApiOperation({ summary: 'Lấy ứng viên tiềm năng cho dropdown' })
  @ApiOkResponse({ type: [PotentialCandidateOptionDto] })
  getOptions(
    @Query() query: GetPotentialCandidateOptionsDto,
    @User() user: JwtPayload,
  ) {
    return this.potentialCandidateService.getOptions(query, user);
  }

  @Get('summary')
  @Permission('student.read')
  @ApiOperation({ summary: 'Lấy số liệu tổng quan ứng viên và học viên' })
  @ApiOkResponse({ type: PotentialCandidateSummaryResponseDto })
  getSummary(@User() user: JwtPayload) {
    return this.potentialCandidateService.getSummary(user);
  }

  @Get()
  @Permission('student.read')
  @ApiOperation({ summary: 'Lấy danh sách ứng viên tiềm năng' })
  @ApiOkResponse({ type: PotentialCandidateListResponseDto })
  findAll(@Query() query: GetPotentialCandidateDto, @User() user: JwtPayload) {
    return this.potentialCandidateService.findAll(query, user);
  }

  @Get(':id/class-options')
  @Permission('student.read')
  @ApiOperation({
    summary: 'Lớp có thể xếp khi chuyển lead thành học viên (kèm lịch học)',
  })
  getClassOptions(
    @Param('id', ParseUUIDPipe) id: string,
    @User() user: JwtPayload,
  ) {
    return this.potentialCandidateService.getConvertClassOptions(id, user);
  }

  @Post(':id/convert')
  @Permission(['student.update', POTENTIAL_CANDIDATE_UPDATE_PERMISSION])
  @ApiOperation({
    summary: 'Chuyển lead thành học viên',
    description:
      'Sale (lead mình phụ trách/tạo) hoặc admin chi nhánh: xếp lớp, đổi trạng thái Học thử → Đang học và tạo tài khoản học sinh (mật khẩu 123456). Giữ nguyên thông tin đăng ký, phụ huynh và Sale.',
  })
  convert(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ConvertPotentialCandidateDto,
    @User() user: JwtPayload,
  ) {
    return this.potentialCandidateService.convertToStudent(id, dto, user);
  }

  @Get(':id')
  @Permission('student.read')
  @ApiOperation({ summary: 'Lấy chi tiết ứng viên tiềm năng' })
  @ApiOkResponse({ type: PotentialCandidateResponseDto })
  findOne(@Param('id', ParseUUIDPipe) id: string, @User() user: JwtPayload) {
    return this.potentialCandidateService.findOne(id, user);
  }

  @Post()
  // Vai trò CRM cũ có `student.create` vẫn tạo được; nhân viên chỉ cần quyền tạo lead riêng.
  @Permission(['student.create', POTENTIAL_CANDIDATE_CREATE_PERMISSION])
  @ApiOperation({ summary: 'Tạo hồ sơ học viên tiềm năng' })
  @ApiCreatedResponse({ type: PotentialCandidateResponseDto })
  create(@Body() dto: CreatePotentialCandidateDto, @User() user: JwtPayload) {
    return this.potentialCandidateService.create(dto, user);
  }

  @Patch(':id')
  @Permission(['student.update', POTENTIAL_CANDIDATE_UPDATE_PERMISSION], {
    ownRecord: true,
  })
  @ApiOperation({ summary: 'Cập nhật ứng viên tiềm năng' })
  @ApiOkResponse({ type: PotentialCandidateResponseDto })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdatePotentialCandidateDto,
    @User() user: JwtPayload,
  ) {
    return this.potentialCandidateService.update(id, dto, user);
  }

  @Delete(':id')
  @Permission(['student.delete', POTENTIAL_CANDIDATE_DELETE_PERMISSION], {
    ownRecord: true,
  })
  @ApiOperation({ summary: 'Xóa ứng viên tiềm năng' })
  @ApiOkResponse({ type: PotentialCandidateResponseDto })
  remove(@Param('id', ParseUUIDPipe) id: string, @User() user: JwtPayload) {
    return this.potentialCandidateService.remove(id, user);
  }
}
