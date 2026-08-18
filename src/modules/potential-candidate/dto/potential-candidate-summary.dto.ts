import { ApiProperty } from '@nestjs/swagger';

export class PotentialCandidateSummaryResponseDto {
  @ApiProperty({ description: 'Số ứng viên đang được chăm sóc' })
  lead!: number;

  @ApiProperty({ description: 'Số học viên đang học' })
  studying!: number;

  @ApiProperty({ description: 'Số học viên đang bảo lưu' })
  reserved!: number;

  @ApiProperty({ description: 'Số học viên đã nghỉ học' })
  stopped!: number;
}
