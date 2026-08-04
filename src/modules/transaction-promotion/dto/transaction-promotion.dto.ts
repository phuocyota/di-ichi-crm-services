import { ApiProperty } from '@nestjs/swagger';
import { BaseDto } from 'src/common/dto/base.dto';
import { PaginationResponseDto } from 'src/common/dto/pagination.dto';

export class TransactionPromotionResponseDto extends BaseDto {
  @ApiProperty({ description: 'Trường transactionId', required: true })
  transactionId!: string;

  @ApiProperty({ description: 'Trường promotionId', required: true })
  promotionId!: string;

  @ApiProperty({ description: 'Trường appliedAmount', required: true })
  appliedAmount!: number;
}

export class TransactionPromotionListResponseDto extends PaginationResponseDto<TransactionPromotionResponseDto> {
  @ApiProperty({
    description: 'Danh sách Áp dụng khuyến mãi',
    type: [TransactionPromotionResponseDto],
  })
  declare data: TransactionPromotionResponseDto[];
}
