import { ApiProperty } from '@nestjs/swagger';
import { BaseDto } from 'src/common/dto/base.dto';
import { PaginationResponseDto } from 'src/common/dto/pagination.dto';

export class StaffResponseDto extends BaseDto {
  @ApiProperty({ description: 'Trường code', required: true })
  code!: string;

  @ApiProperty({ description: 'Trường branchId', required: true })
  branchId!: string;

  @ApiProperty({ description: 'Trường departmentId', required: false })
  departmentId?: string | null;

  @ApiProperty({ description: 'Trường positionId', required: false })
  positionId?: string | null;

  @ApiProperty({ description: 'Trường specialtyId', required: false })
  specialtyId?: string | null;

  @ApiProperty({ description: 'Trường name', required: true })
  name!: string;

  @ApiProperty({ description: 'Trường type', required: true })
  type!: string;

  @ApiProperty({ description: 'Trường phone', required: false })
  phone?: string | null;

  @ApiProperty({ description: 'Trường email', required: false })
  email?: string | null;

  @ApiProperty({ description: 'Trường status', required: true })
  status!: string;

  @ApiProperty({ description: 'Trường startDate', required: false })
  startDate?: string | null;

  @ApiProperty({ description: 'Trường birthDate', required: false })
  birthDate?: string | null;

  @ApiProperty({ description: 'Trường gender', required: false })
  gender?: string | null;

  @ApiProperty({ description: 'Trường citizenId', required: false })
  citizenId?: string | null;

  @ApiProperty({ description: 'Trường address', required: false })
  address?: string | null;

  @ApiProperty({ description: 'Trường major', required: false })
  major?: string | null;

  @ApiProperty({ description: 'Trường degree', required: false })
  degree?: string | null;

  @ApiProperty({ description: 'Trường experienceYears', required: false })
  experienceYears?: number | null;

  @ApiProperty({ description: 'Trường languages', required: false })
  languages?: Record<string, unknown> | null;

  @ApiProperty({ description: 'Trường skills', required: false })
  skills?: Record<string, unknown> | null;

  @ApiProperty({ description: 'Trường deletedAt', required: false })
  deletedAt?: string | null;
}

export class StaffListResponseDto extends PaginationResponseDto<StaffResponseDto> {
  @ApiProperty({ description: 'Danh sách Nhân sự', type: [StaffResponseDto] })
  declare data: StaffResponseDto[];
}
