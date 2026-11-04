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
import { RefundService } from './refund.service';
import { CreateRefundDto, UpdateRefundDto } from './dto/create-refund.dto';
import { GetRefundDto } from './dto/get-refund.dto';
import { RefundListResponseDto, RefundResponseDto } from './dto/refund.dto';

@ApiTags('Hoàn tiền')
@ApiBearerAuth('access-token')
@Controller('refund')
export class RefundController {
  constructor(private readonly refundService: RefundService) {}

  @Post()
  @Permission('refund.create')
  @ApiOperation({ summary: 'Tạo Hoàn tiền' })
  @ApiCreatedResponse({ type: RefundResponseDto })
  create(@Body() dto: CreateRefundDto, @User() user: JwtPayload) {
    return this.refundService.create(dto, user);
  }

  @Get()
  @Permission('refund.read')
  @ApiOperation({ summary: 'Lấy danh sách Hoàn tiền' })
  @ApiOkResponse({ type: RefundListResponseDto })
  findAll(@Query() query: GetRefundDto) {
    return this.refundService.findAll(query);
  }

  @Get(':id')
  @Permission('refund.read')
  @ApiOperation({ summary: 'Lấy chi tiết Hoàn tiền' })
  @ApiOkResponse({ type: RefundResponseDto })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.refundService.findOne(id);
  }

  @Patch(':id')
  @Permission('refund.update')
  @ApiOperation({ summary: 'Cập nhật Hoàn tiền' })
  @ApiOkResponse({ type: RefundResponseDto })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateRefundDto,
    @User() user: JwtPayload,
  ) {
    return this.refundService.update(id, dto, user);
  }

  @Delete(':id')
  @Permission('refund.delete')
  @ApiOperation({ summary: 'Xóa Hoàn tiền' })
  @ApiOkResponse({ type: RefundResponseDto })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.refundService.remove(id);
  }
}
