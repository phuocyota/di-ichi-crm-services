import * as Transformer from 'class-transformer';
import * as Validator from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationRequestDto } from 'src/common/dto/pagination.dto';

export class GetStaffDto extends PaginationRequestDto {
  @ApiPropertyOptional({ description: 'Lọc theo trường code' })
  @Validator.IsOptional()
  @Validator.IsString()
  code?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường branchId' })
  @Validator.IsOptional()
  @Validator.IsUUID()
  branchId?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường departmentId' })
  @Validator.IsOptional()
  @Validator.IsUUID()
  departmentId?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường positionId' })
  @Validator.IsOptional()
  @Validator.IsUUID()
  positionId?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường specialtyId' })
  @Validator.IsOptional()
  @Validator.IsUUID()
  specialtyId?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường name' })
  @Validator.IsOptional()
  @Validator.IsString()
  name?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường type' })
  @Validator.IsOptional()
  @Validator.IsString()
  type?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường phone' })
  @Validator.IsOptional()
  @Validator.IsString()
  phone?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường email' })
  @Validator.IsOptional()
  @Validator.IsString()
  email?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường status' })
  @Validator.IsOptional()
  @Validator.IsString()
  status?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường startDate' })
  @Validator.IsOptional()
  @Validator.IsDateString()
  startDate?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường birthDate' })
  @Validator.IsOptional()
  @Validator.IsDateString()
  birthDate?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường gender' })
  @Validator.IsOptional()
  @Validator.IsString()
  gender?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường citizenId' })
  @Validator.IsOptional()
  @Validator.IsString()
  citizenId?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường major' })
  @Validator.IsOptional()
  @Validator.IsString()
  major?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường degree' })
  @Validator.IsOptional()
  @Validator.IsString()
  degree?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường experienceYears' })
  @Validator.IsOptional()
  @Transformer.Type(() => Number)
  @Validator.IsInt()
  @Validator.Min(0)
  experienceYears?: number;

  @ApiPropertyOptional({ description: 'Lọc theo trường deletedAt' })
  @Validator.IsOptional()
  @Validator.IsDateString()
  deletedAt?: string;
}
