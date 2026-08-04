import { ApiProperty } from '@nestjs/swagger';
import { BaseDto } from 'src/common/dto/base.dto';
import { PaginationResponseDto } from 'src/common/dto/pagination.dto';

export class ManualDiscountResponseDto extends BaseDto {
  @ApiProperty({ description: 'Trường transactionId', required: true })
  transactionId!: string;

  @ApiProperty({ description: 'Trường amount', required: true })
  amount!: number;

  @ApiProperty({ description: 'Trường reason', required: true })
  reason!: string;

  @ApiProperty({ description: 'Trường approvedBy', required: true })
  approvedBy!: string;
}

export class ManualDiscountListResponseDto extends PaginationResponseDto<ManualDiscountResponseDto> {
  @ApiProperty({
    description: 'Danh sách Giảm giá thủ công',
    type: [ManualDiscountResponseDto],
  })
  declare data: ManualDiscountResponseDto[];
}
