import { ApiProperty } from '@nestjs/swagger';

export class ZoomTokenResponseDto {
  @ApiProperty({
    description: 'Meeting SDK JWT; truyền vào trường signature của Zoom SDK',
  })
  token!: string;

  @ApiProperty({ description: 'Meeting SDK Key dùng để khởi tạo Zoom SDK' })
  sdkKey!: string;

  @ApiProperty({
    description: 'Thời điểm token hết hạn theo ISO-8601',
    example: '2026-08-14T10:00:00.000Z',
  })
  expiresAt!: string;
}
