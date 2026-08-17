import { ApiProperty } from '@nestjs/swagger';
import { BaseDto } from 'src/common/dto/base.dto';
import { PaginationResponseDto } from 'src/common/dto/pagination.dto';

export class CandidateAppointmentResponseDto extends BaseDto {
  @ApiProperty()
  branchId!: string;

  @ApiProperty({ required: false, nullable: true })
  candidateId?: string | null;

  @ApiProperty({ required: false, nullable: true })
  customerId?: string | null;

  @ApiProperty()
  customer!: string;

  @ApiProperty()
  phone!: string;

  @ApiProperty()
  scheduledAt!: Date;

  @ApiProperty()
  type!: string;

  @ApiProperty()
  room!: string;

  @ApiProperty()
  status!: string;
}

export class CandidateAppointmentListResponseDto extends PaginationResponseDto<CandidateAppointmentResponseDto> {
  @ApiProperty({ type: [CandidateAppointmentResponseDto] })
  declare data: CandidateAppointmentResponseDto[];
}
