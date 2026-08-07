import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

class StaffSummaryStatisticsDto {
  @ApiProperty() totalStaff!: number;
  @ApiProperty() teachers!: number;
  @ApiProperty() employees!: number;
  @ApiProperty() activeStaff!: number;
  @ApiProperty() inactiveStaff!: number;
}

class DepartmentChartPointDto {
  @ApiProperty() departmentId!: string;
  @ApiProperty() name!: string;
  @ApiProperty() value!: number;
}

class SpecialtyChartPointDto {
  @ApiProperty() specialtyId!: string;
  @ApiProperty() name!: string;
  @ApiProperty() value!: number;
  @ApiProperty() fill!: string;
}

class MonthlyKpiPointDto {
  @ApiProperty() month!: string;
  @ApiProperty() score!: number;
}

class KpiCompletionPointDto {
  @ApiProperty() name!: string;
  @ApiProperty() value!: number;
  @ApiProperty() fill!: string;
}

class StaffSummaryChartsDto {
  @ApiProperty({ type: [DepartmentChartPointDto] })
  departments!: DepartmentChartPointDto[];

  @ApiProperty({ type: [SpecialtyChartPointDto] })
  specialties!: SpecialtyChartPointDto[];

  @ApiProperty({ type: [MonthlyKpiPointDto] })
  monthlyKpi!: MonthlyKpiPointDto[];

  @ApiProperty({ type: [KpiCompletionPointDto] })
  kpiCompletion!: KpiCompletionPointDto[];
}

class StaffNeedAttentionDto {
  @ApiProperty() id!: string;
  @ApiProperty() code!: string;
  @ApiProperty() name!: string;
  @ApiPropertyOptional({ nullable: true }) position!: string | null;
  @ApiPropertyOptional({ nullable: true }) department!: string | null;
  @ApiProperty() status!: string;
}

export class StaffSummaryResponseDto {
  @ApiProperty({ type: StaffSummaryStatisticsDto })
  statistics!: StaffSummaryStatisticsDto;

  @ApiProperty({ type: StaffSummaryChartsDto })
  charts!: StaffSummaryChartsDto;

  @ApiProperty({ type: [StaffNeedAttentionDto] })
  staffsNeedAttention!: StaffNeedAttentionDto[];
}
