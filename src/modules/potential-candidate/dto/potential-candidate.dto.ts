import { ApiProperty } from '@nestjs/swagger';
import { StudentGuardianResponseDto } from 'src/modules/student-guardian/dto/student-guardian.dto';
import { StudentResponseDto } from 'src/modules/student/dto/student.dto';

export class PotentialCandidateResponseDto extends StudentResponseDto {
  @ApiProperty({ type: [StudentGuardianResponseDto] })
  guardians!: StudentGuardianResponseDto[];
}
