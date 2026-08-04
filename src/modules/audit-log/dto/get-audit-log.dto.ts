import * as Validator from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationRequestDto } from 'src/common/dto/pagination.dto';

export class GetAuditLogDto extends PaginationRequestDto {
  @ApiPropertyOptional({ description: 'Lọc theo trường actorUserId' })
  @Validator.IsOptional()
  @Validator.IsUUID()
  actorUserId?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường entityType' })
  @Validator.IsOptional()
  @Validator.IsString()
  entityType?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường entityId' })
  @Validator.IsOptional()
  @Validator.IsUUID()
  entityId?: string;

  @ApiPropertyOptional({ description: 'Lọc theo trường action' })
  @Validator.IsOptional()
  @Validator.IsString()
  action?: string;
}
