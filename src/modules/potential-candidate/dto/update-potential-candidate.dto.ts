import { PartialType } from '@nestjs/swagger';
import { CreatePotentialCandidateDto } from './create-potential-candidate.dto';

export class UpdatePotentialCandidateDto extends PartialType(
  CreatePotentialCandidateDto,
) {}
