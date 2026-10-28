import { Module } from '@nestjs/common';
import { DashboardController } from './dashboard.controller';
import { DashboardService } from './dashboard.service';
import { CrmDashboardService } from './crm-dashboard.service';

@Module({
  controllers: [DashboardController],
  providers: [DashboardService, CrmDashboardService],
})
export class DashboardModule {}
