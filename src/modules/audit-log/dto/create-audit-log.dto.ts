import * as Validator from 'class-validator';
import { ApiProperty, PartialType } from '@nestjs/swagger';

export class CreateAuditLogDto {
  @ApiProperty({ description: 'Trường actorUserId', required: false })
  @Validator.IsOptional()
  @Validator.IsUUID()
  actorUserId?: string;

  @ApiProperty({ description: 'Trường entityType', required: true })
  @Validator.IsString()
  @Validator.IsNotEmpty()
  entityType!: string;

  @ApiProperty({ description: 'Trường entityId', required: true })
  @Validator.IsUUID()
  @Validator.IsNotEmpty()
  entityId!: string;

  @ApiProperty({ description: 'Trường action', required: true })
  @Validator.IsString()
  @Validator.IsNotEmpty()
  action!: string;

  @ApiProperty({ description: 'Trường beforeData', required: false })
  @Validator.IsOptional()
  @Validator.IsObject()
  beforeData?: Record<string, unknown>;

  @ApiProperty({ description: 'Trường afterData', required: false })
  @Validator.IsOptional()
  @Validator.IsObject()
  afterData?: Record<string, unknown>;

  @ApiProperty({ description: 'Trường note', required: false })
  @Validator.IsOptional()
  @Validator.IsString()
  note?: string;
}

export class UpdateAuditLogDto extends PartialType(CreateAuditLogDto, {
  skipNullProperties: false,
}) {}
