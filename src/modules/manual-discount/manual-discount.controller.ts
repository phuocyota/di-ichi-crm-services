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
import { ManualDiscountService } from './manual-discount.service';
import {
  CreateManualDiscountDto,
  UpdateManualDiscountDto,
} from './dto/create-manual-discount.dto';
import { GetManualDiscountDto } from './dto/get-manual-discount.dto';
import {
  ManualDiscountListResponseDto,
  ManualDiscountResponseDto,
} from './dto/manual-discount.dto';

@ApiTags('Giảm giá thủ công')
@ApiBearerAuth('access-token')
@Controller('manual-discount')
export class ManualDiscountController {
  constructor(private readonly manualDiscountService: ManualDiscountService) {}

  @Post()
  @Permission('manualDiscount.create')
  @ApiOperation({ summary: 'Tạo Giảm giá thủ công' })
  @ApiCreatedResponse({ type: ManualDiscountResponseDto })
  create(@Body() dto: CreateManualDiscountDto, @User() user: JwtPayload) {
    return this.manualDiscountService.create(dto, user);
  }

  @Get()
  @Permission('manualDiscount.read')
  @ApiOperation({ summary: 'Lấy danh sách Giảm giá thủ công' })
  @ApiOkResponse({ type: ManualDiscountListResponseDto })
  findAll(@Query() query: GetManualDiscountDto) {
    return this.manualDiscountService.findAll(query);
  }

  @Get(':id')
  @Permission('manualDiscount.read')
  @ApiOperation({ summary: 'Lấy chi tiết Giảm giá thủ công' })
  @ApiOkResponse({ type: ManualDiscountResponseDto })
  findOne(@Param('id', ParseUUIDPipe) id: string) {
    return this.manualDiscountService.findOne(id);
  }

  @Patch(':id')
  @Permission('manualDiscount.update')
  @ApiOperation({ summary: 'Cập nhật Giảm giá thủ công' })
  @ApiOkResponse({ type: ManualDiscountResponseDto })
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateManualDiscountDto,
    @User() user: JwtPayload,
  ) {
    return this.manualDiscountService.update(id, dto, user);
  }

  @Delete(':id')
  @Permission('manualDiscount.delete')
  @ApiOperation({ summary: 'Xóa Giảm giá thủ công' })
  @ApiOkResponse({ type: ManualDiscountResponseDto })
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.manualDiscountService.remove(id);
  }
}
