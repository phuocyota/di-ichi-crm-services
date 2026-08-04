import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CrmModule } from 'src/crm/crm.module';
import { AttendanceRecordController } from './attendance-record.controller';
import { AttendanceRecordEntity } from './attendance-record.entity';
import { AttendanceRecordService } from './attendance-record.service';

@Module({
  imports: [TypeOrmModule.forFeature([AttendanceRecordEntity]), CrmModule],
  controllers: [AttendanceRecordController],
  providers: [AttendanceRecordService],
  exports: [AttendanceRecordService],
})
export class AttendanceRecordModule {}
