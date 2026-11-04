import * as Validator from 'class-validator';
import { ApiProperty, PartialType } from '@nestjs/swagger';

export class CreateNotificationDto {
  @ApiProperty({ description: 'Trường userId', required: true })
  @Validator.IsUUID()
  @Validator.IsNotEmpty()
  userId!: string;

  @ApiProperty({ description: 'Trường type', required: true })
  @Validator.IsString()
  @Validator.IsNotEmpty()
  type!: string;

  @ApiProperty({ description: 'Trường title', required: true })
  @Validator.IsString()
  @Validator.IsNotEmpty()
  title!: string;

  @ApiProperty({ description: 'Trường content', required: true })
  @Validator.IsString()
  @Validator.IsNotEmpty()
  content!: string;

  @ApiProperty({ description: 'Trường targetPath', required: false })
  @Validator.IsOptional()
  @Validator.IsString()
  targetPath?: string;

  @ApiProperty({ description: 'Trường readAt', required: false })
  @Validator.IsOptional()
  @Validator.IsDateString()
  readAt?: string;
}

export class UpdateNotificationDto extends PartialType(CreateNotificationDto, {
  skipNullProperties: false,
}) {}
