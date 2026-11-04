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
import { TransactionVoucherService } from './transaction-voucher.service';
import {
  CreateTransactionVoucherDto,
  UpdateTransactionVoucherDto,
} from './dto/create-transaction-voucher.dto';
import { GetTransactionVoucherDto } from './dto/get-transaction-voucher.dto';
import {
  TransactionVoucherListResponseDto,
  TransactionVoucherResponseDto,
} from './dto/transaction-voucher.dto';

@ApiTags('Áp dụng voucher')
@ApiBearerAuth('access-token')
@Controller('transaction-voucher')
export class TransactionVoucherController {
  constructor(
    private readonly transactionVoucherService: TransactionVoucherService,
  ) {}

  @Post()
  @Permission('transactionVoucher.create')
  @ApiOperation({ summary: 'Tạo Áp dụng voucher' })
  @ApiCreatedResponse({ type: TransactionVoucherResponseDto })
  create(@Body() dto: CreateTransactionVoucherDto, @User() user: JwtPayload) {
    return this.transactionVoucherService.create(dto, user);
  }

  @Get()
  @Permission('transactionVoucher.read')
  @ApiOperation({ summary: 'Lấy danh sách Áp dụng voucher' })
  @ApiOkResponse({ type: TransactionVoucherListResponseDto })
  findAll(@Query() query: GetTransactionVoucherDto) {
    return this.transactionVoucherService.findAll(query);
  }

  @Get(':id')
  @Permission('transactionVoucher.read')
  @ApiOperation({ summary: 'Lấy chi tiết Áp dụng voucher' })
  @ApiOkResponse({ type: TransactionVoucherResponseDto })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.transactionVoucherService.findOne(id);
  }

  @Patch(':id')
  @Permission('transactionVoucher.update')
  @ApiOperation({ summary: 'Cập nhật Áp dụng voucher' })
  @ApiOkResponse({ type: TransactionVoucherResponseDto })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateTransactionVoucherDto,
    @User() user: JwtPayload,
  ) {
    return this.transactionVoucherService.update(id, dto, user);
  }

  @Delete(':id')
  @Permission('transactionVoucher.delete')
  @ApiOperation({ summary: 'Xóa Áp dụng voucher' })
  @ApiOkResponse({ type: TransactionVoucherResponseDto })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.transactionVoucherService.remove(id);
  }
}
