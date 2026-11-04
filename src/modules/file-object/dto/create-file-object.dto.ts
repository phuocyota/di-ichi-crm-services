import * as Transformer from 'class-transformer';
import * as Validator from 'class-validator';
import { ApiProperty, PartialType } from '@nestjs/swagger';

export class CreateFileObjectDto {
  @ApiProperty({ description: 'Trường fileName', required: true })
  @Validator.IsString()
  @Validator.IsNotEmpty()
  fileName!: string;

  @ApiProperty({ description: 'Trường mimeType', required: true })
  @Validator.IsString()
  @Validator.IsNotEmpty()
  mimeType!: string;

  @ApiProperty({ description: 'Trường sizeBytes', required: true })
  @Transformer.Type(() => Number)
  @Validator.IsNumber()
  @Validator.Min(0)
  @Validator.IsNotEmpty()
  sizeBytes!: number;

  @ApiProperty({ description: 'Trường storageKey', required: true })
  @Validator.IsString()
  @Validator.IsNotEmpty()
  storageKey!: string;

  @ApiProperty({ description: 'Trường uploadedBy', required: true })
  @Validator.IsUUID()
  @Validator.IsNotEmpty()
  uploadedBy!: string;
}

export class UpdateFileObjectDto extends PartialType(CreateFileObjectDto, {
  skipNullProperties: false,
}) {}
