import { ApiProperty } from '@nestjs/swagger';
import { BaseDto } from 'src/common/dto/base.dto';
import { PaginationResponseDto } from 'src/common/dto/pagination.dto';

export class DepartmentResponseDto extends BaseDto {
  @ApiProperty({ description: 'Trường code', required: true })
  code!: string;

  @ApiProperty({ description: 'Trường name', required: true })
  name!: string;

  @ApiProperty({ description: 'Trường status', required: true })
  status!: string;
}

export class DepartmentListResponseDto extends PaginationResponseDto<DepartmentResponseDto> {
  @ApiProperty({
    description: 'Danh sách Bộ phận',
    type: [DepartmentResponseDto],
  })
  declare data: DepartmentResponseDto[];
}
