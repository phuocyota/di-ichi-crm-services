import { ApiProperty } from '@nestjs/swagger';
import { BaseDto } from 'src/common/dto/base.dto';
import { PaginationResponseDto } from 'src/common/dto/pagination.dto';

export class RefundResponseDto extends BaseDto {
  @ApiProperty({ description: 'Trường transactionId', required: true })
  transactionId!: string;

  @ApiProperty({ description: 'Trường paymentId', required: false })
  paymentId?: string | null;

  @ApiProperty({ description: 'Trường amount', required: true })
  amount!: number;

  @ApiProperty({ description: 'Trường method', required: true })
  method!: string;

  @ApiProperty({ description: 'Trường reason', required: true })
  reason!: string;

  @ApiProperty({ description: 'Trường status', required: true })
  status!: string;
}

export class RefundListResponseDto extends PaginationResponseDto<RefundResponseDto> {
  @ApiProperty({
    description: 'Danh sách Hoàn tiền',
    type: [RefundResponseDto],
  })
  declare data: RefundResponseDto[];
}
