import * as Validator from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationRequestDto } from 'src/common/dto/pagination.dto';

export class GetStudentStatusHistoryDto extends PaginationRequestDto {
  @ApiPropertyOptional({ description: 'Lọc theo trường studentId' })
  @Validator.IsOptional()
  @Validator.IsUUID()
  studentId?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường fromStatus' })
  @Validator.IsOptional()
  @Validator.IsString()
  fromStatus?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường toStatus' })
  @Validator.IsOptional()
  @Validator.IsString()
  toStatus?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường fromDate' })
  @Validator.IsOptional()
  @Validator.IsDateString()
  fromDate?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường toDate' })
  @Validator.IsOptional()
  @Validator.IsDateString()
  toDate?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường actorId' })
  @Validator.IsOptional()
  @Validator.IsUUID()
  actorId?: string;
}
