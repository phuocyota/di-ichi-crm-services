import { Module } from '@nestjs/common';
import { PotentialCandidateController } from './potential-candidate.controller';
import { PotentialCandidateService } from './potential-candidate.service';

@Module({
  controllers: [PotentialCandidateController],
  providers: [PotentialCandidateService],
})
export class PotentialCandidateModule {}
