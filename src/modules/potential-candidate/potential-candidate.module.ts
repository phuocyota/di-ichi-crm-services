import { Module } from '@nestjs/common';
import { AccountProvisioningService } from '../user-account/account-provisioning.service';
import { PotentialCandidateController } from './potential-candidate.controller';
import { PotentialCandidateService } from './potential-candidate.service';
import { PublicRegistrationController } from './public-registration.controller';

@Module({
  controllers: [PotentialCandidateController, PublicRegistrationController],
  providers: [PotentialCandidateService, AccountProvisioningService],
})
export class PotentialCandidateModule {}
