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
import { QrPaymentService } from './qr-payment.service';
import {
  CreateQrPaymentDto,
  UpdateQrPaymentDto,
} from './dto/create-qr-payment.dto';
import { GetQrPaymentDto } from './dto/get-qr-payment.dto';
import {
  QrPaymentListResponseDto,
  QrPaymentResponseDto,
} from './dto/qr-payment.dto';

@ApiTags('Thanh toán QR')
@ApiBearerAuth('access-token')
@Controller('qr-payment')
export class QrPaymentController {
  constructor(private readonly qrPaymentService: QrPaymentService) {}

  @Post()
  @Permission('qrPayment.create')
  @ApiOperation({ summary: 'Tạo Thanh toán QR' })
  @ApiCreatedResponse({ type: QrPaymentResponseDto })
  create(@Body() dto: CreateQrPaymentDto, @User() user: JwtPayload) {
    return this.qrPaymentService.create(dto, user);
  }

  @Get()
  @Permission('qrPayment.read')
  @ApiOperation({ summary: 'Lấy danh sách Thanh toán QR' })
  @ApiOkResponse({ type: QrPaymentListResponseDto })
  findAll(@Query() query: GetQrPaymentDto) {
    return this.qrPaymentService.findAll(query);
  }

  @Get(':id')
  @Permission('qrPayment.read')
  @ApiOperation({ summary: 'Lấy chi tiết Thanh toán QR' })
  @ApiOkResponse({ type: QrPaymentResponseDto })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.qrPaymentService.findOne(id);
  }

  @Patch(':id')
  @Permission('qrPayment.update')
  @ApiOperation({ summary: 'Cập nhật Thanh toán QR' })
  @ApiOkResponse({ type: QrPaymentResponseDto })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateQrPaymentDto,
    @User() user: JwtPayload,
  ) {
    return this.qrPaymentService.update(id, dto, user);
  }

  @Delete(':id')
  @Permission('qrPayment.delete')
  @ApiOperation({ summary: 'Xóa Thanh toán QR' })
  @ApiOkResponse({ type: QrPaymentResponseDto })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.qrPaymentService.remove(id);
  }
}
