import { ApiProperty } from '@nestjs/swagger';
import * as Validator from 'class-validator';

export class CreateZoomTokenDto {
  @ApiProperty({
    description: 'Zoom meeting hoặc webinar number, chỉ gồm chữ số',
    example: '12345678901',
  })
  @Validator.IsString()
  @Validator.Matches(/^\d{9,11}$/, {
    message: 'meetingNumber phải gồm từ 9 đến 11 chữ số',
  })
  meetingNumber!: string;

  @ApiProperty({
    description: '0: participant, 1: host',
    enum: [0, 1],
    example: 0,
  })
  @Validator.IsInt()
  @Validator.IsIn([0, 1])
  role!: 0 | 1;
}
