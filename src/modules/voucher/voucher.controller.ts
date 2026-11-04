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
import { VoucherService } from './voucher.service';
import { CreateVoucherDto, UpdateVoucherDto } from './dto/create-voucher.dto';
import { GetVoucherDto } from './dto/get-voucher.dto';
import { VoucherListResponseDto, VoucherResponseDto } from './dto/voucher.dto';

@ApiTags('Voucher')
@ApiBearerAuth('access-token')
@Controller('voucher')
export class VoucherController {
  constructor(private readonly voucherService: VoucherService) {}

  @Post()
  @Permission('voucher.create')
  @ApiOperation({ summary: 'Tạo Voucher' })
  @ApiCreatedResponse({ type: VoucherResponseDto })
  create(@Body() dto: CreateVoucherDto, @User() user: JwtPayload) {
    return this.voucherService.create(dto, user);
  }

  @Get()
  @Permission('voucher.read')
  @ApiOperation({ summary: 'Lấy danh sách Voucher' })
  @ApiOkResponse({ type: VoucherListResponseDto })
  findAll(@Query() query: GetVoucherDto) {
    return this.voucherService.findAll(query);
  }

  @Get(':id')
  @Permission('voucher.read')
  @ApiOperation({ summary: 'Lấy chi tiết Voucher' })
  @ApiOkResponse({ type: VoucherResponseDto })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.voucherService.findOne(id);
  }

  @Patch(':id')
  @Permission('voucher.update')
  @ApiOperation({ summary: 'Cập nhật Voucher' })
  @ApiOkResponse({ type: VoucherResponseDto })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateVoucherDto,
    @User() user: JwtPayload,
  ) {
    return this.voucherService.update(id, dto, user);
  }

  @Delete(':id')
  @Permission('voucher.delete')
  @ApiOperation({ summary: 'Xóa Voucher' })
  @ApiOkResponse({ type: VoucherResponseDto })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.voucherService.remove(id);
  }
}
