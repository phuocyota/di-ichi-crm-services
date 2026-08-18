import * as Validator from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationRequestDto } from 'src/common/dto/pagination.dto';
import { StudentStatus } from 'src/common/enum/student-status.enum';

export class GetStudentDto extends PaginationRequestDto {
  @ApiPropertyOptional({ description: 'Lọc theo trường code' })
  @Validator.IsOptional()
  @Validator.IsString()
  code?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường branchId' })
  @Validator.IsOptional()
  @Validator.IsUUID()
  branchId?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường name' })
  @Validator.IsOptional()
  @Validator.IsString()
  name?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường gender' })
  @Validator.IsOptional()
  @Validator.IsString()
  gender?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường birthDate' })
  @Validator.IsOptional()
  @Validator.IsDateString()
  birthDate?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường phone' })
  @Validator.IsOptional()
  @Validator.IsString()
  phone?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường email' })
  @Validator.IsOptional()
  @Validator.IsString()
  email?: string;

  @ApiPropertyOptional({
    description: 'Lọc theo trường status',
    enum: StudentStatus,
  })
  @Validator.IsOptional()
  @Validator.IsEnum(StudentStatus)
  status?: StudentStatus;

  @ApiPropertyOptional({ description: 'Lọc theo trường enrollmentDate' })
  @Validator.IsOptional()
  @Validator.IsDateString()
  enrollmentDate?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường deletedAt' })
  @Validator.IsOptional()
  @Validator.IsDateString()
  deletedAt?: string;
}
