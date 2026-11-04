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
import { PositionService } from './position.service';
import {
  CreatePositionDto,
  UpdatePositionDto,
} from './dto/create-position.dto';
import { GetPositionDto } from './dto/get-position.dto';
import {
  PositionListResponseDto,
  PositionResponseDto,
} from './dto/position.dto';

@ApiTags('Chức vụ')
@ApiBearerAuth('access-token')
@Controller('position')
export class PositionController {
  constructor(private readonly positionService: PositionService) {}

  @Post()
  @Permission('position.create')
  @ApiOperation({ summary: 'Tạo Chức vụ' })
  @ApiCreatedResponse({ type: PositionResponseDto })
  create(@Body() dto: CreatePositionDto, @User() user: JwtPayload) {
    return this.positionService.create(dto, user);
  }

  @Get()
  @Permission('position.read')
  @ApiOperation({ summary: 'Lấy danh sách Chức vụ' })
  @ApiOkResponse({ type: PositionListResponseDto })
  findAll(@Query() query: GetPositionDto) {
    return this.positionService.findAll(query);
  }

  @Get(':id')
  @Permission('position.read')
  @ApiOperation({ summary: 'Lấy chi tiết Chức vụ' })
  @ApiOkResponse({ type: PositionResponseDto })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.positionService.findOne(id);
  }

  @Patch(':id')
  @Permission('position.update')
  @ApiOperation({ summary: 'Cập nhật Chức vụ' })
  @ApiOkResponse({ type: PositionResponseDto })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdatePositionDto,
    @User() user: JwtPayload,
  ) {
    return this.positionService.update(id, dto, user);
  }

  @Delete(':id')
  @Permission('position.delete')
  @ApiOperation({ summary: 'Xóa Chức vụ' })
  @ApiOkResponse({ type: PositionResponseDto })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.positionService.remove(id);
  }
}
