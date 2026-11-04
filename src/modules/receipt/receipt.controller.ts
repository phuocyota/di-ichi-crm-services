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
import { ReceiptService } from './receipt.service';
import { CreateReceiptDto, UpdateReceiptDto } from './dto/create-receipt.dto';
import { GetReceiptDto } from './dto/get-receipt.dto';
import { ReceiptListResponseDto, ReceiptResponseDto } from './dto/receipt.dto';

@ApiTags('Phiếu thu')
@ApiBearerAuth('access-token')
@Controller('receipt')
export class ReceiptController {
  constructor(private readonly receiptService: ReceiptService) {}

  @Post()
  @Permission('receipt.create')
  @ApiOperation({ summary: 'Tạo Phiếu thu' })
  @ApiCreatedResponse({ type: ReceiptResponseDto })
  create(@Body() dto: CreateReceiptDto, @User() user: JwtPayload) {
    return this.receiptService.create(dto, user);
  }

  @Get()
  @Permission('receipt.read')
  @ApiOperation({ summary: 'Lấy danh sách Phiếu thu' })
  @ApiOkResponse({ type: ReceiptListResponseDto })
  findAll(@Query() query: GetReceiptDto) {
    return this.receiptService.findAll(query);
  }

  @Get(':id')
  @Permission('receipt.read')
  @ApiOperation({ summary: 'Lấy chi tiết Phiếu thu' })
  @ApiOkResponse({ type: ReceiptResponseDto })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.receiptService.findOne(id);
  }

  @Patch(':id')
  @Permission('receipt.update')
  @ApiOperation({ summary: 'Cập nhật Phiếu thu' })
  @ApiOkResponse({ type: ReceiptResponseDto })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateReceiptDto,
    @User() user: JwtPayload,
  ) {
    return this.receiptService.update(id, dto, user);
  }

  @Delete(':id')
  @Permission('receipt.delete')
  @ApiOperation({ summary: 'Xóa Phiếu thu' })
  @ApiOkResponse({ type: ReceiptResponseDto })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.receiptService.remove(id);
  }
}
