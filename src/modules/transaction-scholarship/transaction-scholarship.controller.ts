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
import { TransactionScholarshipService } from './transaction-scholarship.service';
import {
  CreateTransactionScholarshipDto,
  UpdateTransactionScholarshipDto,
} from './dto/create-transaction-scholarship.dto';
import { GetTransactionScholarshipDto } from './dto/get-transaction-scholarship.dto';
import {
  TransactionScholarshipListResponseDto,
  TransactionScholarshipResponseDto,
} from './dto/transaction-scholarship.dto';

@ApiTags('Áp dụng học bổng')
@ApiBearerAuth('access-token')
@Controller('transaction-scholarship')
export class TransactionScholarshipController {
  constructor(
    private readonly transactionScholarshipService: TransactionScholarshipService,
  ) {}

  @Post()
  @Permission('transactionScholarship.create')
  @ApiOperation({ summary: 'Tạo Áp dụng học bổng' })
  @ApiCreatedResponse({ type: TransactionScholarshipResponseDto })
  create(
    @Body() dto: CreateTransactionScholarshipDto,
    @User() user: JwtPayload,
  ) {
    return this.transactionScholarshipService.create(dto, user);
  }

  @Get()
  @Permission('transactionScholarship.read')
  @ApiOperation({ summary: 'Lấy danh sách Áp dụng học bổng' })
  @ApiOkResponse({ type: TransactionScholarshipListResponseDto })
  findAll(@Query() query: GetTransactionScholarshipDto) {
    return this.transactionScholarshipService.findAll(query);
  }

  @Get(':id')
  @Permission('transactionScholarship.read')
  @ApiOperation({ summary: 'Lấy chi tiết Áp dụng học bổng' })
  @ApiOkResponse({ type: TransactionScholarshipResponseDto })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.transactionScholarshipService.findOne(id);
  }

  @Patch(':id')
  @Permission('transactionScholarship.update')
  @ApiOperation({ summary: 'Cập nhật Áp dụng học bổng' })
  @ApiOkResponse({ type: TransactionScholarshipResponseDto })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateTransactionScholarshipDto,
    @User() user: JwtPayload,
  ) {
    return this.transactionScholarshipService.update(id, dto, user);
  }

  @Delete(':id')
  @Permission('transactionScholarship.delete')
  @ApiOperation({ summary: 'Xóa Áp dụng học bổng' })
  @ApiOkResponse({ type: TransactionScholarshipResponseDto })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.transactionScholarshipService.remove(id);
  }
}
