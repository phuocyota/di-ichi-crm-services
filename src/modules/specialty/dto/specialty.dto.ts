import { ApiProperty } from '@nestjs/swagger';
import { BaseDto } from 'src/common/dto/base.dto';
import { PaginationResponseDto } from 'src/common/dto/pagination.dto';

export class SpecialtyResponseDto extends BaseDto {
  @ApiProperty({ description: 'Trường code', required: true })
  code!: string;

  @ApiProperty({ description: 'Trường name', required: true })
  name!: string;

  @ApiProperty({ description: 'Trường status', required: true })
  status!: string;
}

export class SpecialtyListResponseDto extends PaginationResponseDto<SpecialtyResponseDto> {
  @ApiProperty({
    description: 'Danh sách Chuyên môn',
    type: [SpecialtyResponseDto],
  })
  declare data: SpecialtyResponseDto[];
}
