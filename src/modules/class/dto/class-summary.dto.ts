import { ApiProperty } from '@nestjs/swagger';

class ClassStatisticsDto {
  @ApiProperty() totalClasses!: number;
  @ApiProperty() activeClasses!: number;
  @ApiProperty() upcomingClasses!: number;
  @ApiProperty() finishedClasses!: number;
}

class MonthlyClassDto {
  @ApiProperty() month!: string;
  @ApiProperty() classes!: number;
}

class ClassStatusDistributionDto {
  @ApiProperty() name!: string;
  @ApiProperty() value!: number;
  @ApiProperty() fill!: string;
}

class ClassChartsDto {
  @ApiProperty({ type: [MonthlyClassDto] })
  monthlyClasses!: MonthlyClassDto[];

  @ApiProperty({ type: [ClassStatusDistributionDto] })
  statusDistribution!: ClassStatusDistributionDto[];
}

export class ClassSummaryResponseDto {
  @ApiProperty({ type: ClassStatisticsDto })
  statistics!: ClassStatisticsDto;

  @ApiProperty({ type: ClassChartsDto })
  charts!: ClassChartsDto;
}
