import { Transform } from 'class-transformer';
import * as Validator from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class LoginDto {
  @ApiProperty({ example: 'admin@example.com' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toLowerCase() : value,
  )
  @Validator.IsEmail()
  email!: string;

  @ApiProperty({ writeOnly: true, minLength: 1, maxLength: 200 })
  @Validator.IsString()
  @Validator.IsNotEmpty()
  @Validator.MaxLength(200)
  password!: string;
}
