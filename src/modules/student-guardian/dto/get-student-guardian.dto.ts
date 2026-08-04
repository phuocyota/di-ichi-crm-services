import * as Transformer from 'class-transformer';
import * as Validator from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationRequestDto } from 'src/common/dto/pagination.dto';

export class GetStudentGuardianDto extends PaginationRequestDto {
  @ApiPropertyOptional({ description: 'Lọc theo trường studentId' })
  @Validator.IsOptional()
  @Validator.IsUUID()
  studentId?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường name' })
  @Validator.IsOptional()
  @Validator.IsString()
  name?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường phone' })
  @Validator.IsOptional()
  @Validator.IsString()
  phone?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường relationship' })
  @Validator.IsOptional()
  @Validator.IsString()
  relationship?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường isPrimary' })
  @Validator.IsOptional()
  @Transformer.Transform(({ value }: { value: unknown }): unknown =>
    value === 'true' ? true : value === 'false' ? false : value,
  )
  @Validator.IsBoolean()
  isPrimary?: boolean;
}
