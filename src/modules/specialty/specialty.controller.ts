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
import { SpecialtyService } from './specialty.service';
import {
  CreateSpecialtyDto,
  UpdateSpecialtyDto,
} from './dto/create-specialty.dto';
import { GetSpecialtyDto } from './dto/get-specialty.dto';
import {
  SpecialtyListResponseDto,
  SpecialtyResponseDto,
} from './dto/specialty.dto';

@ApiTags('Chuyên môn')
@ApiBearerAuth('access-token')
@Controller('specialty')
export class SpecialtyController {
  constructor(private readonly specialtyService: SpecialtyService) {}

  @Post()
  @Permission('specialty.create')
  @ApiOperation({ summary: 'Tạo Chuyên môn' })
  @ApiCreatedResponse({ type: SpecialtyResponseDto })
  create(@Body() dto: CreateSpecialtyDto, @User() user: JwtPayload) {
    return this.specialtyService.create(dto, user);
  }

  @Get()
  @Permission('specialty.read')
  @ApiOperation({ summary: 'Lấy danh sách Chuyên môn' })
  @ApiOkResponse({ type: SpecialtyListResponseDto })
  findAll(@Query() query: GetSpecialtyDto) {
    return this.specialtyService.findAll(query);
  }

  @Get(':id')
  @Permission('specialty.read')
  @ApiOperation({ summary: 'Lấy chi tiết Chuyên môn' })
  @ApiOkResponse({ type: SpecialtyResponseDto })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.specialtyService.findOne(id);
  }

  @Patch(':id')
  @Permission('specialty.update')
  @ApiOperation({ summary: 'Cập nhật Chuyên môn' })
  @ApiOkResponse({ type: SpecialtyResponseDto })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateSpecialtyDto,
    @User() user: JwtPayload,
  ) {
    return this.specialtyService.update(id, dto, user);
  }

  @Delete(':id')
  @Permission('specialty.delete')
  @ApiOperation({ summary: 'Xóa Chuyên môn' })
  @ApiOkResponse({ type: SpecialtyResponseDto })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.specialtyService.remove(id);
  }
}
