import * as Validator from 'class-validator';
import { ApiProperty, PartialType } from '@nestjs/swagger';

export class CreateDocumentDto {
  @ApiProperty({ description: 'Trường fileId', required: true })
  @Validator.IsUUID()
  @Validator.IsNotEmpty()
  fileId!: string;

  @ApiProperty({ description: 'Trường title', required: true })
  @Validator.IsString()
  @Validator.IsNotEmpty()
  title!: string;

  @ApiProperty({
    description: 'Trường type',
    required: true,
    enum: ['docx', 'pdf', 'pptx', 'xlsx', 'other'],
  })
  @Validator.IsIn(['docx', 'pdf', 'pptx', 'xlsx', 'other'])
  @Validator.IsString()
  @Validator.IsNotEmpty()
  type!: string;

  @ApiProperty({ description: 'Trường ownerId', required: true })
  @Validator.IsUUID()
  @Validator.IsNotEmpty()
  ownerId!: string;
}

export class UpdateDocumentDto extends PartialType(CreateDocumentDto, {
  skipNullProperties: false,
}) {}
