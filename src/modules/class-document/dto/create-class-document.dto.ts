import * as Validator from 'class-validator';
import { ApiProperty, PartialType } from '@nestjs/swagger';

export class CreateClassDocumentDto {
  @ApiProperty({ description: 'Trường classId', required: true })
  @Validator.IsUUID()
  @Validator.IsNotEmpty()
  classId!: string;

  @ApiProperty({ description: 'Trường documentId', required: true })
  @Validator.IsUUID()
  @Validator.IsNotEmpty()
  documentId!: string;
}

export class UpdateClassDocumentDto extends PartialType(
  CreateClassDocumentDto,
  { skipNullProperties: false },
) {}
