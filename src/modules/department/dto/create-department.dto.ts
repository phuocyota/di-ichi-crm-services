import * as Validator from 'class-validator';
import { ApiProperty, PartialType } from '@nestjs/swagger';

export class CreateDepartmentDto {
  @ApiProperty({ description: 'Trường code', required: true })
  @Validator.IsString()
  @Validator.IsNotEmpty()
  code!: string;

  @ApiProperty({ description: 'Trường name', required: true })
  @Validator.IsString()
  @Validator.IsNotEmpty()
  name!: string;

  @ApiProperty({ description: 'Trường status', required: true })
  @Validator.IsString()
  @Validator.IsNotEmpty()
  status!: string;
}

export class UpdateDepartmentDto extends PartialType(CreateDepartmentDto, {
  skipNullProperties: false,
}) {}
