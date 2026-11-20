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
import { EnrollmentService } from './enrollment.service';
import {
  CreateEnrollmentDto,
  UpdateEnrollmentDto,
} from './dto/create-enrollment.dto';
import { GetEnrollmentDto } from './dto/get-enrollment.dto';
import {
  EnrollmentListResponseDto,
  EnrollmentResponseDto,
} from './dto/enrollment.dto';

@ApiTags('Ghi danh')
@ApiBearerAuth('access-token')
@Controller('enrollment')
export class EnrollmentController {
  constructor(private readonly enrollmentService: EnrollmentService) {}

  @Post()
  @Permission('enrollment.create')
  @ApiOperation({ summary: 'Tạo Ghi danh' })
  @ApiCreatedResponse({ type: EnrollmentResponseDto })
  create(@Body() dto: CreateEnrollmentDto, @User() user: JwtPayload) {
    return this.enrollmentService.create(dto, user);
  }

  @Get()
  @Permission('enrollment.read', { portalScoped: true })
  @ApiOperation({ summary: 'Lấy danh sách Ghi danh' })
  @ApiOkResponse({ type: EnrollmentListResponseDto })
  findAll(@Query() query: GetEnrollmentDto, @User() user: JwtPayload) {
    return this.enrollmentService.findAll(query, user);
  }

  @Get(':id')
  @Permission('enrollment.read')
  @ApiOperation({ summary: 'Lấy chi tiết Ghi danh' })
  @ApiOkResponse({ type: EnrollmentResponseDto })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.enrollmentService.findOne(id);
  }

  @Patch(':id')
  @Permission('enrollment.update')
  @ApiOperation({ summary: 'Cập nhật Ghi danh' })
  @ApiOkResponse({ type: EnrollmentResponseDto })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateEnrollmentDto,
    @User() user: JwtPayload,
  ) {
    return this.enrollmentService.update(id, dto, user);
  }

  @Delete(':id')
  @Permission('enrollment.delete')
  @ApiOperation({ summary: 'Xóa Ghi danh' })
  @ApiOkResponse({ type: EnrollmentResponseDto })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.enrollmentService.remove(id);
  }
}
