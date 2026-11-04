import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import * as Validator from 'class-validator';
import {
  CANDIDATE_APPOINTMENT_STATUSES,
  CANDIDATE_APPOINTMENT_TYPES,
} from '../candidate-appointment.constants';

export class CreateCandidateAppointmentDto {
  @ApiProperty()
  @Validator.IsUUID()
  branchId!: string;

  @ApiPropertyOptional({ nullable: true })
  @Validator.IsOptional()
  @Validator.IsUUID()
  candidateId?: string | null;

  @ApiPropertyOptional({ description: 'Bắt buộc khi không có candidateId' })
  @Validator.ValidateIf(
    (value: CreateCandidateAppointmentDto) => !value.candidateId,
  )
  @Validator.IsString()
  @Validator.IsNotEmpty()
  customer?: string;

  @ApiPropertyOptional({ description: 'Bắt buộc khi không có candidateId' })
  @Validator.ValidateIf(
    (value: CreateCandidateAppointmentDto) => !value.candidateId,
  )
  @Validator.IsString()
  @Validator.IsNotEmpty()
  phone?: string;

  @ApiProperty({ example: '2026-08-17T09:30:00+07:00' })
  @Validator.IsDateString()
  scheduledAt!: string;

  @ApiProperty({ enum: CANDIDATE_APPOINTMENT_TYPES })
  @Validator.IsIn(CANDIDATE_APPOINTMENT_TYPES)
  type!: (typeof CANDIDATE_APPOINTMENT_TYPES)[number];

  @ApiProperty({ example: 'Room 3' })
  @Validator.IsString()
  @Validator.IsNotEmpty()
  room!: string;

  @ApiProperty({ enum: CANDIDATE_APPOINTMENT_STATUSES })
  @Validator.IsIn(CANDIDATE_APPOINTMENT_STATUSES)
  status!: (typeof CANDIDATE_APPOINTMENT_STATUSES)[number];
}

export class UpdateCandidateAppointmentDto extends PartialType(
  CreateCandidateAppointmentDto,
  { skipNullProperties: false },
) {}
