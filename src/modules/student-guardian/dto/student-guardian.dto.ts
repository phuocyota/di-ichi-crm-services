import { ApiProperty } from '@nestjs/swagger';
import { BaseDto } from 'src/common/dto/base.dto';
import { PaginationResponseDto } from 'src/common/dto/pagination.dto';

export class StudentGuardianResponseDto extends BaseDto {
  @ApiProperty({ description: 'Trường studentId', required: true })
  studentId!: string;

  @ApiProperty({ description: 'Trường name', required: true })
  name!: string;

  @ApiProperty({ description: 'Trường phone', required: true })
  phone!: string;

  @ApiProperty({ description: 'Trường relationship', required: true })
  relationship!: string;

  @ApiProperty({ description: 'Trường isPrimary', required: true })
  isPrimary!: boolean;
}

export class StudentGuardianListResponseDto extends PaginationResponseDto<StudentGuardianResponseDto> {
  @ApiProperty({
    description: 'Danh sách Người giám hộ',
    type: [StudentGuardianResponseDto],
  })
  declare data: StudentGuardianResponseDto[];
}
