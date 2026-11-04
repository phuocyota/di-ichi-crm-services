import * as Transformer from 'class-transformer';
import * as Validator from 'class-validator';
import { ApiProperty, PartialType } from '@nestjs/swagger';

export class CreateStudentGuardianDto {
  @ApiProperty({ description: 'Trường studentId', required: true })
  @Validator.IsUUID()
  @Validator.IsNotEmpty()
  studentId!: string;

  @ApiProperty({ description: 'Trường name', required: true })
  @Validator.IsString()
  @Validator.IsNotEmpty()
  name!: string;

  @ApiProperty({ description: 'Trường phone', required: true })
  @Validator.IsString()
  @Validator.IsNotEmpty()
  phone!: string;

  @ApiProperty({ description: 'Trường relationship', required: true })
  @Validator.IsString()
  @Validator.IsNotEmpty()
  relationship!: string;

  @ApiProperty({ description: 'Trường isPrimary', required: false })
  @Validator.ValidateIf(
    (_object: unknown, value: unknown) => value !== undefined,
  )
  @Transformer.Transform(({ value }: { value: unknown }): unknown =>
    value === 'true' ? true : value === 'false' ? false : value,
  )
  @Validator.IsBoolean()
  isPrimary?: boolean;
}

export class UpdateStudentGuardianDto extends PartialType(
  CreateStudentGuardianDto,
  { skipNullProperties: false },
) {}
