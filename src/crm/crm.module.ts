import { Module } from '@nestjs/common';
import { CrmService } from './crm.service';
import { CrmSeedService } from './crm-seed.service';

@Module({
  providers: [CrmService, CrmSeedService],
  exports: [CrmService],
})
export class CrmModule {}
