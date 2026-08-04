import { ApiProperty } from '@nestjs/swagger';
import { BaseDto } from 'src/common/dto/base.dto';
import { PaginationResponseDto } from 'src/common/dto/pagination.dto';

export class BranchResponseDto extends BaseDto {
  @ApiProperty({ description: 'Trường code', required: true })
  code!: string;

  @ApiProperty({ description: 'Trường name', required: true })
  name!: string;

  @ApiProperty({ description: 'Trường address', required: false })
  address?: string | null;

  @ApiProperty({ description: 'Trường status', required: true })
  status!: string;
}

export class BranchListResponseDto extends PaginationResponseDto<BranchResponseDto> {
  @ApiProperty({ description: 'Danh sách Cơ sở', type: [BranchResponseDto] })
  declare data: BranchResponseDto[];
}
