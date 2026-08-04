import { ApiProperty } from '@nestjs/swagger';
import { BaseDto } from 'src/common/dto/base.dto';
import { PaginationResponseDto } from 'src/common/dto/pagination.dto';

export class VoucherResponseDto extends BaseDto {
  @ApiProperty({ description: 'Trường code', required: true })
  code!: string;

  @ApiProperty({
    description: 'Trường discountType',
    required: true,
    enum: ['fixed', 'percentage'],
  })
  discountType!: string;

  @ApiProperty({ description: 'Trường discountValue', required: true })
  discountValue!: number;

  @ApiProperty({ description: 'Trường validFrom', required: true })
  validFrom!: string;

  @ApiProperty({ description: 'Trường validTo', required: true })
  validTo!: string;

  @ApiProperty({ description: 'Trường usageLimit', required: true })
  usageLimit!: number;

  @ApiProperty({ description: 'Trường status', required: true })
  status!: string;
}

export class VoucherListResponseDto extends PaginationResponseDto<VoucherResponseDto> {
  @ApiProperty({ description: 'Danh sách Voucher', type: [VoucherResponseDto] })
  declare data: VoucherResponseDto[];
}
