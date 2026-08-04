import { ApiProperty } from '@nestjs/swagger';
import { BaseDto } from 'src/common/dto/base.dto';
import { PaginationResponseDto } from 'src/common/dto/pagination.dto';

export class PositionResponseDto extends BaseDto {
  @ApiProperty({ description: 'Trường code', required: true })
  code!: string;

  @ApiProperty({ description: 'Trường name', required: true })
  name!: string;

  @ApiProperty({ description: 'Trường status', required: true })
  status!: string;
}

export class PositionListResponseDto extends PaginationResponseDto<PositionResponseDto> {
  @ApiProperty({
    description: 'Danh sách Chức vụ',
    type: [PositionResponseDto],
  })
  declare data: PositionResponseDto[];
}
