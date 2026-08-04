import { ApiProperty } from '@nestjs/swagger';
import { BaseDto } from 'src/common/dto/base.dto';
import { PaginationResponseDto } from 'src/common/dto/pagination.dto';

export class ScholarshipResponseDto extends BaseDto {
  @ApiProperty({ description: 'Trường code', required: true })
  code!: string;

  @ApiProperty({ description: 'Trường name', required: true })
  name!: string;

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

  @ApiProperty({ description: 'Trường status', required: true })
  status!: string;
}

export class ScholarshipListResponseDto extends PaginationResponseDto<ScholarshipResponseDto> {
  @ApiProperty({
    description: 'Danh sách Học bổng',
    type: [ScholarshipResponseDto],
  })
  declare data: ScholarshipResponseDto[];
}
