import * as Validator from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationRequestDto } from 'src/common/dto/pagination.dto';

export class GetAuthSessionDto extends PaginationRequestDto {
  @ApiPropertyOptional({ description: 'Lọc theo trường userId' })
  @Validator.IsOptional()
  @Validator.IsUUID()
  userId?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường expiresAt' })
  @Validator.IsOptional()
  @Validator.IsDateString()
  expiresAt?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường revokedAt' })
  @Validator.IsOptional()
  @Validator.IsDateString()
  revokedAt?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường ipAddress' })
  @Validator.IsOptional()
  @Validator.IsString()
  ipAddress?: string;
}
