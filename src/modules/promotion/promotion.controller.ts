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
import { PromotionService } from './promotion.service';
import {
  CreatePromotionDto,
  UpdatePromotionDto,
} from './dto/create-promotion.dto';
import { GetPromotionDto } from './dto/get-promotion.dto';
import {
  PromotionListResponseDto,
  PromotionResponseDto,
} from './dto/promotion.dto';

@ApiTags('Khuyến mãi')
@ApiBearerAuth('access-token')
@Controller('promotion')
export class PromotionController {
  constructor(private readonly promotionService: PromotionService) {}

  @Post()
  @Permission('promotion.create')
  @ApiOperation({ summary: 'Tạo Khuyến mãi' })
  @ApiCreatedResponse({ type: PromotionResponseDto })
  create(@Body() dto: CreatePromotionDto, @User() user: JwtPayload) {
    return this.promotionService.create(dto, user);
  }

  @Get()
  @Permission('promotion.read')
  @ApiOperation({ summary: 'Lấy danh sách Khuyến mãi' })
  @ApiOkResponse({ type: PromotionListResponseDto })
  findAll(@Query() query: GetPromotionDto) {
    return this.promotionService.findAll(query);
  }

  @Get(':id')
  @Permission('promotion.read')
  @ApiOperation({ summary: 'Lấy chi tiết Khuyến mãi' })
  @ApiOkResponse({ type: PromotionResponseDto })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.promotionService.findOne(id);
  }

  @Patch(':id')
  @Permission('promotion.update')
  @ApiOperation({ summary: 'Cập nhật Khuyến mãi' })
  @ApiOkResponse({ type: PromotionResponseDto })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdatePromotionDto,
    @User() user: JwtPayload,
  ) {
    return this.promotionService.update(id, dto, user);
  }

  @Delete(':id')
  @Permission('promotion.delete')
  @ApiOperation({ summary: 'Xóa Khuyến mãi' })
  @ApiOkResponse({ type: PromotionResponseDto })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.promotionService.remove(id);
  }
}
