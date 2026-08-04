import * as Validator from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationRequestDto } from 'src/common/dto/pagination.dto';

export class GetClassStaffDto extends PaginationRequestDto {
  @ApiPropertyOptional({ description: 'Lọc theo trường classId' })
  @Validator.IsOptional()
  @Validator.IsUUID()
  classId?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường staffId' })
  @Validator.IsOptional()
  @Validator.IsUUID()
  staffId?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường role' })
  @Validator.IsOptional()
  @Validator.IsIn(['teacher', 'assistant'])
  @Validator.IsString()
  role?: string;
}
