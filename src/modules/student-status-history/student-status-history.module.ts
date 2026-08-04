import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CrmModule } from 'src/crm/crm.module';
import { StudentStatusHistoryController } from './student-status-history.controller';
import { StudentStatusHistoryEntity } from './student-status-history.entity';
import { StudentStatusHistoryService } from './student-status-history.service';

@Module({
  imports: [TypeOrmModule.forFeature([StudentStatusHistoryEntity]), CrmModule],
  controllers: [StudentStatusHistoryController],
  providers: [StudentStatusHistoryService],
  exports: [StudentStatusHistoryService],
})
export class StudentStatusHistoryModule {}
