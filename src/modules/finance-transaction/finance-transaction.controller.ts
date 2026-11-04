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
import { FinanceTransactionService } from './finance-transaction.service';
import {
  CreateFinanceTransactionDto,
  UpdateFinanceTransactionDto,
} from './dto/create-finance-transaction.dto';
import { GetFinanceTransactionDto } from './dto/get-finance-transaction.dto';
import {
  FinanceTransactionListResponseDto,
  FinanceTransactionResponseDto,
} from './dto/finance-transaction.dto';

@ApiTags('Khoản phải thu')
@ApiBearerAuth('access-token')
@Controller('finance-transaction')
export class FinanceTransactionController {
  constructor(
    private readonly financeTransactionService: FinanceTransactionService,
  ) {}

  @Post()
  @Permission('financeTransaction.create')
  @ApiOperation({ summary: 'Tạo Khoản phải thu' })
  @ApiCreatedResponse({ type: FinanceTransactionResponseDto })
  create(@Body() dto: CreateFinanceTransactionDto, @User() user: JwtPayload) {
    return this.financeTransactionService.create(dto, user);
  }

  @Get()
  @Permission('financeTransaction.read')
  @ApiOperation({ summary: 'Lấy danh sách Khoản phải thu' })
  @ApiOkResponse({ type: FinanceTransactionListResponseDto })
  findAll(@Query() query: GetFinanceTransactionDto) {
    return this.financeTransactionService.findAll(query);
  }

  @Get(':id')
  @Permission('financeTransaction.read')
  @ApiOperation({ summary: 'Lấy chi tiết Khoản phải thu' })
  @ApiOkResponse({ type: FinanceTransactionResponseDto })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.financeTransactionService.findOne(id);
  }

  @Patch(':id')
  @Permission('financeTransaction.update')
  @ApiOperation({ summary: 'Cập nhật Khoản phải thu' })
  @ApiOkResponse({ type: FinanceTransactionResponseDto })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateFinanceTransactionDto,
    @User() user: JwtPayload,
  ) {
    return this.financeTransactionService.update(id, dto, user);
  }

  @Delete(':id')
  @Permission('financeTransaction.delete')
  @ApiOperation({ summary: 'Xóa Khoản phải thu' })
  @ApiOkResponse({ type: FinanceTransactionResponseDto })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.financeTransactionService.remove(id);
  }
}
