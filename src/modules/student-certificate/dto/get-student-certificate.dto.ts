import * as Transformer from 'class-transformer';
import * as Validator from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationRequestDto } from 'src/common/dto/pagination.dto';

export class GetStudentCertificateDto extends PaginationRequestDto {
  @ApiPropertyOptional({ description: 'Lọc theo trường studentId' })
  @Validator.IsOptional()
  @Validator.IsUUID()
  studentId?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường courseId' })
  @Validator.IsOptional()
  @Validator.IsUUID()
  courseId?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường title' })
  @Validator.IsOptional()
  @Validator.IsString()
  title?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường issuedAt' })
  @Validator.IsOptional()
  @Validator.IsDateString()
  issuedAt?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường expectedAt' })
  @Validator.IsOptional()
  @Validator.IsDateString()
  expectedAt?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường status' })
  @Validator.IsOptional()
  @Validator.IsString()
  status?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường issuer' })
  @Validator.IsOptional()
  @Validator.IsString()
  issuer?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường score' })
  @Validator.IsOptional()
  @Transformer.Type(() => Number)
  @Validator.IsNumber()
  @Validator.Min(0)
  score?: number;

  @ApiPropertyOptional({ description: 'Lọc theo trường fileId' })
  @Validator.IsOptional()
  @Validator.IsUUID()
  fileId?: string;
}
