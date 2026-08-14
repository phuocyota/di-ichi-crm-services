import { ApiProperty } from '@nestjs/swagger';

export class ZoomTokenResponseDto {
  @ApiProperty({
    description: 'Video SDK JWT; truyền vào client.join của Zoom Video SDK',
  })
  token!: string;

  @ApiProperty({ description: 'Video SDK Key' })
  sdkKey!: string;

  @ApiProperty({
    description: 'Thời điểm token hết hạn theo ISO-8601',
    example: '2026-08-14T10:00:00.000Z',
  })
  expiresAt!: string;
}
