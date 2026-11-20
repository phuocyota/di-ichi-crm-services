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
import { ScoreService } from './score.service';
import { CreateScoreDto, UpdateScoreDto } from './dto/create-score.dto';
import { GetScoreDto } from './dto/get-score.dto';
import { ScoreListResponseDto, ScoreResponseDto } from './dto/score.dto';

@ApiTags('Điểm số')
@ApiBearerAuth('access-token')
@Controller('score')
export class ScoreController {
  constructor(private readonly scoreService: ScoreService) {}

  @Post()
  @Permission('score.create')
  @ApiOperation({ summary: 'Tạo Điểm số' })
  @ApiCreatedResponse({ type: ScoreResponseDto })
  create(@Body() dto: CreateScoreDto, @User() user: JwtPayload) {
    return this.scoreService.create(dto, user);
  }

  @Get()
  @Permission('score.read', { portalScoped: true })
  @ApiOperation({ summary: 'Lấy danh sách Điểm số' })
  @ApiOkResponse({ type: ScoreListResponseDto })
  findAll(@Query() query: GetScoreDto, @User() user: JwtPayload) {
    return this.scoreService.findAll(query, user);
  }

  @Get(':id')
  @Permission('score.read')
  @ApiOperation({ summary: 'Lấy chi tiết Điểm số' })
  @ApiOkResponse({ type: ScoreResponseDto })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.scoreService.findOne(id);
  }

  @Patch(':id')
  @Permission('score.update')
  @ApiOperation({ summary: 'Cập nhật Điểm số' })
  @ApiOkResponse({ type: ScoreResponseDto })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateScoreDto,
    @User() user: JwtPayload,
  ) {
    return this.scoreService.update(id, dto, user);
  }

  @Delete(':id')
  @Permission('score.delete')
  @ApiOperation({ summary: 'Xóa Điểm số' })
  @ApiOkResponse({ type: ScoreResponseDto })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.scoreService.remove(id);
  }
}
