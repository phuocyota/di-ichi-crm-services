import * as Transformer from 'class-transformer';
import * as Validator from 'class-validator';
import { ApiProperty, PartialType } from '@nestjs/swagger';
import { MessageJobStatus } from '../message-job.enum';

export class CreateMessageJobDto {
  @ApiProperty({ description: 'Trường audience', required: true })
  @Validator.IsString()
  @Validator.IsNotEmpty()
  audience!: string;

  @ApiProperty({ description: 'Trường title', required: true })
  @Validator.IsString()
  @Validator.IsNotEmpty()
  title!: string;

  @ApiProperty({ description: 'Trường content', required: true })
  @Validator.IsString()
  @Validator.IsNotEmpty()
  content!: string;

  @ApiProperty({
    description: 'Trường status',
    required: true,
    enum: MessageJobStatus,
  })
  @Validator.IsEnum(MessageJobStatus)
  @Validator.IsNotEmpty()
  status!: MessageJobStatus;

  @ApiProperty({ description: 'Trường recipientCount', required: false })
  @Validator.ValidateIf(
    (_object: unknown, value: unknown) => value !== undefined,
  )
  @Transformer.Type(() => Number)
  @Validator.IsInt()
  @Validator.Min(0)
  recipientCount?: number;
}

export class UpdateMessageJobDto extends PartialType(CreateMessageJobDto, {
  skipNullProperties: false,
}) {}
