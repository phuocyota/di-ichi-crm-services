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
