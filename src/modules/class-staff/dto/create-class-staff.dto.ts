import * as Validator from 'class-validator';
import { ApiProperty, PartialType } from '@nestjs/swagger';

export class CreateClassStaffDto {
  @ApiProperty({ description: 'Trường classId', required: true })
  @Validator.IsUUID()
  @Validator.IsNotEmpty()
  classId!: string;

  @ApiProperty({ description: 'Trường staffId', required: true })
  @Validator.IsUUID()
  @Validator.IsNotEmpty()
  staffId!: string;

  @ApiProperty({
    description: 'Trường role',
    required: true,
    enum: ['teacher', 'assistant'],
  })
  @Validator.IsIn(['teacher', 'assistant'])
  @Validator.IsString()
  @Validator.IsNotEmpty()
  role!: string;
}

export class UpdateClassStaffDto extends PartialType(CreateClassStaffDto, {
  skipNullProperties: false,
}) {}
