import * as Validator from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationRequestDto } from 'src/common/dto/pagination.dto';

export class GetNotificationDto extends PaginationRequestDto {
  @ApiPropertyOptional({ description: 'Lọc theo trường userId' })
  @Validator.IsOptional()
  @Validator.IsUUID()
  userId?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường type' })
  @Validator.IsOptional()
  @Validator.IsString()
  type?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường title' })
  @Validator.IsOptional()
  @Validator.IsString()
  title?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường readAt' })
  @Validator.IsOptional()
  @Validator.IsDateString()
  readAt?: string;
}
