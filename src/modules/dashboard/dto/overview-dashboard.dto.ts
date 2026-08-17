import { Type } from 'class-transformer';
import {
  IsDateString,
  IsInt,
  IsTimeZone,
  IsUUID,
  Matches,
  Max,
  Min,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class GetOverviewDashboardDto {
  @ApiProperty()
  @IsUUID()
  branchId!: string;

  @ApiProperty({ example: '2026-08-17' })
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  date!: string;

  @ApiPropertyOptional({ default: 'Asia/Bangkok' })
  @IsTimeZone()
  timezone = 'Asia/Bangkok';

  @ApiPropertyOptional({ default: 6, minimum: 1, maximum: 24 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(24)
  chartMonths = 6;

  @ApiPropertyOptional({ default: 3, minimum: 1, maximum: 20 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(20)
  listLimit = 3;
}

class ValueIncreaseDto {
  @ApiProperty()
  value!: number;

  @ApiProperty()
  todayIncrease!: number;
}

class TodayAppointmentsSummaryDto {
  @ApiProperty()
  value!: number;

  @ApiProperty()
  placementTestCount!: number;
}

class PendingTasksSummaryDto {
  @ApiProperty()
  value!: number;

  @ApiProperty()
  overdueCount!: number;
}

class OverviewSummaryDto {
  @ApiProperty({ type: ValueIncreaseDto })
  calledCandidates!: ValueIncreaseDto;

  @ApiProperty({ type: ValueIncreaseDto })
  newCandidates!: ValueIncreaseDto;

  @ApiProperty({ type: TodayAppointmentsSummaryDto })
  todayAppointments!: TodayAppointmentsSummaryDto;

  @ApiProperty({ type: PendingTasksSummaryDto })
  pendingTasks!: PendingTasksSummaryDto;
}

class CalledCandidatesChartItemDto {
  @ApiProperty()
  month!: string;

  @ApiProperty()
  value!: number;
}

class DashboardTaskDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  content!: string;

  @ApiProperty()
  completed!: boolean;

  @ApiProperty()
  overdue!: boolean;

  @ApiProperty()
  dueAt!: string;
}

class DashboardAppointmentDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  candidateId!: string | null;

  @ApiProperty()
  customer!: string;

  @ApiProperty()
  phone!: string;

  @ApiProperty()
  scheduledAt!: string;

  @ApiProperty()
  type!: string;

  @ApiProperty()
  room!: string;

  @ApiProperty()
  status!: string;
}

class DashboardNewCandidateDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  source!: string;

  @ApiProperty()
  status!: string;

  @ApiProperty()
  nextAction!: string;

  @ApiProperty()
  createdAt!: string;
}

export class OverviewDashboardResponseDto {
  @ApiProperty({ type: OverviewSummaryDto })
  summary!: OverviewSummaryDto;

  @ApiProperty({ type: [CalledCandidatesChartItemDto] })
  calledCandidatesChart!: CalledCandidatesChartItemDto[];

  @ApiProperty({ type: [DashboardTaskDto] })
  todayTasks!: DashboardTaskDto[];

  @ApiProperty({ type: [DashboardAppointmentDto] })
  todayAppointments!: DashboardAppointmentDto[];

  @ApiProperty({ type: [DashboardNewCandidateDto] })
  newCandidates!: DashboardNewCandidateDto[];
}
