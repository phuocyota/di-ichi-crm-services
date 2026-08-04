import { ApiProperty } from '@nestjs/swagger';
import { BaseDto } from 'src/common/dto/base.dto';
import { PaginationResponseDto } from 'src/common/dto/pagination.dto';

export class TransactionScholarshipResponseDto extends BaseDto {
  @ApiProperty({ description: 'Trường transactionId', required: true })
  transactionId!: string;

  @ApiProperty({ description: 'Trường scholarshipId', required: true })
  scholarshipId!: string;

  @ApiProperty({ description: 'Trường appliedAmount', required: true })
  appliedAmount!: number;
}

export class TransactionScholarshipListResponseDto extends PaginationResponseDto<TransactionScholarshipResponseDto> {
  @ApiProperty({
    description: 'Danh sách Áp dụng học bổng',
    type: [TransactionScholarshipResponseDto],
  })
  declare data: TransactionScholarshipResponseDto[];
}
