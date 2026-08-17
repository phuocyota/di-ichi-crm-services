import { ApiProperty } from '@nestjs/swagger';
import { PaginationResponseDto } from 'src/common/dto/pagination.dto';
import { StudentGuardianResponseDto } from 'src/modules/student-guardian/dto/student-guardian.dto';
import { StudentResponseDto } from 'src/modules/student/dto/student.dto';

export class PotentialCandidateResponseDto extends StudentResponseDto {
  @ApiProperty({ type: [StudentGuardianResponseDto] })
  guardians!: StudentGuardianResponseDto[];
}

export class PotentialCandidateListResponseDto extends PaginationResponseDto<PotentialCandidateResponseDto> {
  @ApiProperty({ type: [PotentialCandidateResponseDto] })
  declare data: PotentialCandidateResponseDto[];
}

export class PotentialCandidateOptionDto {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty({ required: false, nullable: true })
  parentPhone?: string | null;

  @ApiProperty({ required: false, nullable: true })
  customerId?: string | null;

  @ApiProperty()
  status!: string;
}
