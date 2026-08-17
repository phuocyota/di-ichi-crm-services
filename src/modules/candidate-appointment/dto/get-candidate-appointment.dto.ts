import { Type } from 'class-transformer';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import * as Validator from 'class-validator';
import {
  CANDIDATE_APPOINTMENT_STATUSES,
  CANDIDATE_APPOINTMENT_TYPES,
} from '../candidate-appointment.constants';

export const APPOINTMENT_SORT_FIELDS = [
  'scheduledAt',
  'createdAt',
  'updatedAt',
  'customer',
] as const;

export class GetCandidateAppointmentDto {
  @ApiProperty()
  @Validator.IsUUID()
  branchId!: string;

  @ApiPropertyOptional()
  @Validator.IsOptional()
  @Validator.IsString()
  q?: string;

  @ApiPropertyOptional({ enum: CANDIDATE_APPOINTMENT_STATUSES })
  @Validator.IsOptional()
  @Validator.IsIn(CANDIDATE_APPOINTMENT_STATUSES)
  status?: (typeof CANDIDATE_APPOINTMENT_STATUSES)[number];

  @ApiPropertyOptional({ enum: CANDIDATE_APPOINTMENT_TYPES })
  @Validator.IsOptional()
  @Validator.IsIn(CANDIDATE_APPOINTMENT_TYPES)
  type?: (typeof CANDIDATE_APPOINTMENT_TYPES)[number];

  @ApiPropertyOptional()
  @Validator.IsOptional()
  @Validator.IsDateString({ strict: true })
  @Validator.Matches(/^\d{4}-\d{2}-\d{2}$/)
  dateFrom?: string;

  @ApiPropertyOptional()
  @Validator.IsOptional()
  @Validator.IsDateString({ strict: true })
  @Validator.Matches(/^\d{4}-\d{2}-\d{2}$/)
  dateTo?: string;

  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @Type(() => Number)
  @Validator.IsInt()
  @Validator.Min(1)
  page = 1;

  @ApiPropertyOptional({ default: 20, minimum: 1, maximum: 100 })
  @Type(() => Number)
  @Validator.IsInt()
  @Validator.Min(1)
  @Validator.Max(100)
  size = 20;

  @ApiPropertyOptional({
    enum: APPOINTMENT_SORT_FIELDS,
    default: 'scheduledAt',
  })
  @Validator.IsIn(APPOINTMENT_SORT_FIELDS)
  sortBy: (typeof APPOINTMENT_SORT_FIELDS)[number] = 'scheduledAt';

  @ApiPropertyOptional({ enum: ['asc', 'desc'], default: 'asc' })
  @Validator.IsIn(['asc', 'desc'])
  sortOrder: 'asc' | 'desc' = 'asc';
}
