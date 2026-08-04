import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CrmModule } from 'src/crm/crm.module';
import { DebtScheduleController } from './debt-schedule.controller';
import { DebtScheduleEntity } from './debt-schedule.entity';
import { DebtScheduleService } from './debt-schedule.service';

@Module({
  imports: [TypeOrmModule.forFeature([DebtScheduleEntity]), CrmModule],
  controllers: [DebtScheduleController],
  providers: [DebtScheduleService],
  exports: [DebtScheduleService],
})
export class DebtScheduleModule {}
