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
import { TransactionPromotionService } from './transaction-promotion.service';
import {
  CreateTransactionPromotionDto,
  UpdateTransactionPromotionDto,
} from './dto/create-transaction-promotion.dto';
import { GetTransactionPromotionDto } from './dto/get-transaction-promotion.dto';
import {
  TransactionPromotionListResponseDto,
  TransactionPromotionResponseDto,
} from './dto/transaction-promotion.dto';

@ApiTags('Áp dụng khuyến mãi')
@ApiBearerAuth('access-token')
@Controller('transaction-promotion')
export class TransactionPromotionController {
  constructor(
    private readonly transactionPromotionService: TransactionPromotionService,
  ) {}

  @Post()
  @Permission('transactionPromotion.create')
  @ApiOperation({ summary: 'Tạo Áp dụng khuyến mãi' })
  @ApiCreatedResponse({ type: TransactionPromotionResponseDto })
  create(@Body() dto: CreateTransactionPromotionDto, @User() user: JwtPayload) {
    return this.transactionPromotionService.create(dto, user);
  }

  @Get()
  @Permission('transactionPromotion.read')
  @ApiOperation({ summary: 'Lấy danh sách Áp dụng khuyến mãi' })
  @ApiOkResponse({ type: TransactionPromotionListResponseDto })
  findAll(@Query() query: GetTransactionPromotionDto) {
    return this.transactionPromotionService.findAll(query);
  }

  @Get(':id')
  @Permission('transactionPromotion.read')
  @ApiOperation({ summary: 'Lấy chi tiết Áp dụng khuyến mãi' })
  @ApiOkResponse({ type: TransactionPromotionResponseDto })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.transactionPromotionService.findOne(id);
  }

  @Patch(':id')
  @Permission('transactionPromotion.update')
  @ApiOperation({ summary: 'Cập nhật Áp dụng khuyến mãi' })
  @ApiOkResponse({ type: TransactionPromotionResponseDto })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateTransactionPromotionDto,
    @User() user: JwtPayload,
  ) {
    return this.transactionPromotionService.update(id, dto, user);
  }

  @Delete(':id')
  @Permission('transactionPromotion.delete')
  @ApiOperation({ summary: 'Xóa Áp dụng khuyến mãi' })
  @ApiOkResponse({ type: TransactionPromotionResponseDto })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.transactionPromotionService.remove(id);
  }
}
