import { ApiProperty } from '@nestjs/swagger';
import { BaseDto } from 'src/common/dto/base.dto';
import { PaginationResponseDto } from 'src/common/dto/pagination.dto';

export class AuditLogResponseDto extends BaseDto {
  @ApiProperty({ description: 'Trường actorUserId', required: false })
  actorUserId?: string | null;

  @ApiProperty({ description: 'Trường entityType', required: true })
  entityType!: string;

  @ApiProperty({ description: 'Trường entityId', required: true })
  entityId!: string;

  @ApiProperty({ description: 'Trường action', required: true })
  action!: string;

  @ApiProperty({ description: 'Trường beforeData', required: false })
  beforeData?: Record<string, unknown> | null;

  @ApiProperty({ description: 'Trường afterData', required: false })
  afterData?: Record<string, unknown> | null;

  @ApiProperty({ description: 'Trường note', required: false })
  note?: string | null;
}

export class AuditLogListResponseDto extends PaginationResponseDto<AuditLogResponseDto> {
  @ApiProperty({
    description: 'Danh sách Nhật ký thay đổi',
    type: [AuditLogResponseDto],
  })
  declare data: AuditLogResponseDto[];
}
