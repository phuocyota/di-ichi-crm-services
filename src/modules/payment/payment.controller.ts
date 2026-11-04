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
import { PaymentService } from './payment.service';
import { CreatePaymentDto, UpdatePaymentDto } from './dto/create-payment.dto';
import { GetPaymentDto } from './dto/get-payment.dto';
import { PaymentListResponseDto, PaymentResponseDto } from './dto/payment.dto';

@ApiTags('Thanh toán')
@ApiBearerAuth('access-token')
@Controller('payment')
export class PaymentController {
  constructor(private readonly paymentService: PaymentService) {}

  @Post()
  @Permission('payment.create')
  @ApiOperation({ summary: 'Tạo Thanh toán' })
  @ApiCreatedResponse({ type: PaymentResponseDto })
  create(@Body() dto: CreatePaymentDto, @User() user: JwtPayload) {
    return this.paymentService.create(dto, user);
  }

  @Get()
  @Permission('payment.read')
  @ApiOperation({ summary: 'Lấy danh sách Thanh toán' })
  @ApiOkResponse({ type: PaymentListResponseDto })
  findAll(@Query() query: GetPaymentDto) {
    return this.paymentService.findAll(query);
  }

  @Get(':id')
  @Permission('payment.read')
  @ApiOperation({ summary: 'Lấy chi tiết Thanh toán' })
  @ApiOkResponse({ type: PaymentResponseDto })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.paymentService.findOne(id);
  }

  @Patch(':id')
  @Permission('payment.update')
  @ApiOperation({ summary: 'Cập nhật Thanh toán' })
  @ApiOkResponse({ type: PaymentResponseDto })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdatePaymentDto,
    @User() user: JwtPayload,
  ) {
    return this.paymentService.update(id, dto, user);
  }

  @Delete(':id')
  @Permission('payment.delete')
  @ApiOperation({ summary: 'Xóa Thanh toán' })
  @ApiOkResponse({ type: PaymentResponseDto })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.paymentService.remove(id);
  }
}
