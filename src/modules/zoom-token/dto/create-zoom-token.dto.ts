import { ApiProperty } from '@nestjs/swagger';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export class CreateZoomTokenDto {
  @ApiProperty({
    description: 'Tên Zoom Video SDK session',
    example: 'lop-hoc-ielts-01',
    maxLength: 200,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  sessionName!: string;

  @ApiProperty({
    description: '0: participant, 1: host/co-host',
    enum: [0, 1],
    example: 0,
  })
  @IsInt()
  @Min(0)
  @Max(1)
  role!: number;

  @ApiProperty({
    description: 'Định danh riêng của user trong Video SDK, tối đa 36 ký tự',
    required: false,
    maxLength: 36,
  })
  @IsOptional()
  @IsString()
  @MaxLength(36)
  userIdentity?: string;
}
