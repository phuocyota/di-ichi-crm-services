import { ApiProperty } from '@nestjs/swagger';
import { StudentStatus } from 'src/common/enum/student-status.enum';

class StudentStatisticsDto {
  @ApiProperty() totalStudents!: number;
  @ApiProperty() trialStudents!: number;
  @ApiProperty() activeStudents!: number;
  @ApiProperty() potentialStudents!: number;
  @ApiProperty() reservedStudents!: number;
  @ApiProperty() stoppedStudents!: number;
}

class StatusDistributionDto {
  @ApiProperty({ enum: StudentStatus }) status!: StudentStatus;
  @ApiProperty() label!: string;
  @ApiProperty() value!: number;
}

class MonthlyEnrollmentDto {
  @ApiProperty() label!: string;
  @ApiProperty() value!: number;
}

class CourseDistributionDto {
  @ApiProperty() courseId!: string;
  @ApiProperty() name!: string;
  @ApiProperty() value!: number;
}

class BranchDistributionDto {
  @ApiProperty() branchId!: string;
  @ApiProperty() name!: string;
  @ApiProperty() value!: number;
}

class StudentChartsDto {
  @ApiProperty({ type: [StatusDistributionDto] })
  statusDistribution!: StatusDistributionDto[];

  @ApiProperty({ type: [MonthlyEnrollmentDto] })
  monthlyEnrollment!: MonthlyEnrollmentDto[];

  @ApiProperty({ type: [CourseDistributionDto] })
  courseDistribution!: CourseDistributionDto[];

  @ApiProperty({ type: [BranchDistributionDto] })
  branchDistribution!: BranchDistributionDto[];
}

export class StudentSummaryResponseDto {
  @ApiProperty({ type: StudentStatisticsDto })
  statistics!: StudentStatisticsDto;

  @ApiProperty({ type: StudentChartsDto })
  charts!: StudentChartsDto;
}
