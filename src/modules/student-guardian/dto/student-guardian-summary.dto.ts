import { ApiProperty } from '@nestjs/swagger';

class GuardianStatisticsDto {
  @ApiProperty() totalGuardians!: number;
  @ApiProperty() activeGuardians!: number;
  @ApiProperty() careNeededGuardians!: number;
  @ApiProperty() debtGuardians!: number;
}

class CommunicationPointDto {
  @ApiProperty() month!: string;
  @ApiProperty() calls!: number;
  @ApiProperty() messages!: number;
  @ApiProperty() meetings!: number;
}

class GuardianStatusPointDto {
  @ApiProperty() name!: string;
  @ApiProperty() value!: number;
  @ApiProperty() fill!: string;
}

class PaymentByBranchDto {
  @ApiProperty() branch!: string;
  @ApiProperty() paid!: number;
  @ApiProperty() debt!: number;
}

class GuardianChartsDto {
  @ApiProperty({ type: [CommunicationPointDto] })
  communication!: CommunicationPointDto[];

  @ApiProperty({ type: [GuardianStatusPointDto] })
  statusDistribution!: GuardianStatusPointDto[];

  @ApiProperty({ type: [PaymentByBranchDto] })
  paymentByBranch!: PaymentByBranchDto[];
}

class RecentCareActivityDto {
  @ApiProperty() id!: string;
  @ApiProperty() type!: string;
  @ApiProperty() title!: string;
  @ApiProperty() parent!: string;
  @ApiProperty({ format: 'date-time' }) time!: string;
  @ApiProperty() status!: string;
}

export class StudentGuardianSummaryResponseDto {
  @ApiProperty({ type: GuardianStatisticsDto })
  statistics!: GuardianStatisticsDto;

  @ApiProperty({ type: GuardianChartsDto })
  charts!: GuardianChartsDto;

  @ApiProperty({ type: [RecentCareActivityDto] })
  recentCareActivities!: RecentCareActivityDto[];
}
