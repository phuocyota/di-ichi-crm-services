import { ApiProperty } from '@nestjs/swagger';

class DashboardSummaryDto {
  @ApiProperty() activeStudents!: number;
  @ApiProperty() newStudents!: number;
  @ApiProperty() activeClasses!: number;
  @ApiProperty() teachers!: number;
  @ApiProperty() monthlyRevenue!: number;
  @ApiProperty() tuitionDebt!: number;
  @ApiProperty() attendanceRate!: number;
  @ApiProperty() unmarkedHomework!: number;
  @ApiProperty() todayClasses!: number;
  @ApiProperty() conversionRate!: number;
}

class RevenuePointDto {
  @ApiProperty() label!: string;
  @ApiProperty() revenue!: number;
}

class FunnelPointDto {
  @ApiProperty() stage!: string;
  @ApiProperty() label!: string;
  @ApiProperty() value!: number;
}

class DistributionPointDto {
  @ApiProperty() name!: string;
  @ApiProperty() value!: number;
}

class BranchDistributionPointDto extends DistributionPointDto {
  @ApiProperty() id!: string;
}

class StudentDistributionDto {
  @ApiProperty({ type: [DistributionPointDto] })
  levels!: DistributionPointDto[];

  @ApiProperty({ type: [DistributionPointDto] })
  ages!: DistributionPointDto[];

  @ApiProperty({ type: [BranchDistributionPointDto] })
  branches!: BranchDistributionPointDto[];
}

class ClassStatusPointDto {
  @ApiProperty() status!: string;
  @ApiProperty() value!: number;
}

class TodayWidgetDto {
  @ApiProperty() type!: string;
  @ApiProperty() value!: number;
  @ApiProperty() note!: string;
}

export class AdminDashboardResponseDto {
  @ApiProperty({ type: DashboardSummaryDto })
  summary!: DashboardSummaryDto;

  @ApiProperty({ type: [RevenuePointDto] })
  revenueSeries!: RevenuePointDto[];

  @ApiProperty({ type: [FunnelPointDto] })
  admissionFunnel!: FunnelPointDto[];

  @ApiProperty({ type: StudentDistributionDto })
  studentDistribution!: StudentDistributionDto;

  @ApiProperty({ type: [ClassStatusPointDto] })
  classStatus!: ClassStatusPointDto[];

  @ApiProperty({ type: [TodayWidgetDto] })
  todayWidgets!: TodayWidgetDto[];
}
