import * as Transformer from 'class-transformer';
import * as Validator from 'class-validator';
import { ApiProperty, PartialType } from '@nestjs/swagger';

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
    enum: ['queued', 'processing', 'completed', 'failed'],
  })
  @Validator.IsIn(['queued', 'processing', 'completed', 'failed'])
  @Validator.IsString()
  @Validator.IsNotEmpty()
  status!: string;

  @ApiProperty({ description: 'Trường recipientCount', required: false })
  @Validator.IsOptional()
  @Transformer.Type(() => Number)
  @Validator.IsInt()
  @Validator.Min(0)
  recipientCount?: number;
}

export class UpdateMessageJobDto extends PartialType(CreateMessageJobDto) {}
