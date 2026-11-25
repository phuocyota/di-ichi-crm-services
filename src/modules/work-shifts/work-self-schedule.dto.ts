import { ApiProperty } from '@nestjs/swagger';
import { Matches } from 'class-validator';

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Khoảng ngày (giờ Việt Nam, gồm cả hai đầu) để nhân viên xem lịch làm của chính mình. */
export class WorkSelfScheduleQueryDto {
  @ApiProperty({
    example: '2026-11-23',
    description: 'Ngày bắt đầu (YYYY-MM-DD)',
  })
  @Matches(DATE, { message: 'from phải có dạng YYYY-MM-DD' })
  from!: string;

  @ApiProperty({
    example: '2026-11-29',
    description: 'Ngày kết thúc (YYYY-MM-DD)',
  })
  @Matches(DATE, { message: 'to phải có dạng YYYY-MM-DD' })
  to!: string;
}
