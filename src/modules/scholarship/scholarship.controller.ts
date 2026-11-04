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
import { ScholarshipService } from './scholarship.service';
import {
  CreateScholarshipDto,
  UpdateScholarshipDto,
} from './dto/create-scholarship.dto';
import { GetScholarshipDto } from './dto/get-scholarship.dto';
import {
  ScholarshipListResponseDto,
  ScholarshipResponseDto,
} from './dto/scholarship.dto';

@ApiTags('Học bổng')
@ApiBearerAuth('access-token')
@Controller('scholarship')
export class ScholarshipController {
  constructor(private readonly scholarshipService: ScholarshipService) {}

  @Post()
  @Permission('scholarship.create')
  @ApiOperation({ summary: 'Tạo Học bổng' })
  @ApiCreatedResponse({ type: ScholarshipResponseDto })
  create(@Body() dto: CreateScholarshipDto, @User() user: JwtPayload) {
    return this.scholarshipService.create(dto, user);
  }

  @Get()
  @Permission('scholarship.read')
  @ApiOperation({ summary: 'Lấy danh sách Học bổng' })
  @ApiOkResponse({ type: ScholarshipListResponseDto })
  findAll(@Query() query: GetScholarshipDto) {
    return this.scholarshipService.findAll(query);
  }

  @Get(':id')
  @Permission('scholarship.read')
  @ApiOperation({ summary: 'Lấy chi tiết Học bổng' })
  @ApiOkResponse({ type: ScholarshipResponseDto })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.scholarshipService.findOne(id);
  }

  @Patch(':id')
  @Permission('scholarship.update')
  @ApiOperation({ summary: 'Cập nhật Học bổng' })
  @ApiOkResponse({ type: ScholarshipResponseDto })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateScholarshipDto,
    @User() user: JwtPayload,
  ) {
    return this.scholarshipService.update(id, dto, user);
  }

  @Delete(':id')
  @Permission('scholarship.delete')
  @ApiOperation({ summary: 'Xóa Học bổng' })
  @ApiOkResponse({ type: ScholarshipResponseDto })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.scholarshipService.remove(id);
  }
}
