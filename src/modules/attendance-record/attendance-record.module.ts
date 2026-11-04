import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ResourceOperationsModule } from 'src/modules/resource-operations.module';
import { AttendanceRecordController } from './attendance-record.controller';
import { AttendanceRecordEntity } from './attendance-record.entity';
import { AttendanceRecordService } from './attendance-record.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([AttendanceRecordEntity]),
    ResourceOperationsModule,
  ],
  controllers: [AttendanceRecordController],
  providers: [AttendanceRecordService],
  exports: [AttendanceRecordService],
})
export class AttendanceRecordModule {}
