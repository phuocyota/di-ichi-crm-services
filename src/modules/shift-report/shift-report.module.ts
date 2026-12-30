import { ShiftReportIntegritySubscriber } from './shift-report-integrity.subscriber';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ShiftReportEntity } from './shift-report.entity';
import { ShiftReportTemplateEntity } from './shift-report-template.entity';
import { ShiftReportRevisionEntity } from './shift-report-revision.entity';
import { ShiftReportController } from './shift-report.controller';
import { ShiftReportSelfController } from './shift-report-self.controller';
import { ShiftReportService } from './shift-report.service';

// Nhân viên nhập và gửi, admin chỉ xem; workflow duyệt chưa mở.
@Module({
  // Route 'shift-reports/me' phải đăng ký trước 'shift-reports/:id'.
  controllers: [ShiftReportSelfController, ShiftReportController],
  providers: [ShiftReportIntegritySubscriber, ShiftReportService],
  imports: [
    TypeOrmModule.forFeature([
      ShiftReportTemplateEntity,
      ShiftReportEntity,
      ShiftReportRevisionEntity,
    ]),
  ],
})
export class ShiftReportModule {}
