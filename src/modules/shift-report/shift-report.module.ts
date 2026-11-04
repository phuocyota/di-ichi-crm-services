import { ShiftReportIntegritySubscriber } from './shift-report-integrity.subscriber';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ShiftReportEntity } from './shift-report.entity';
import { ShiftReportTemplateEntity } from './shift-report-template.entity';
import { ShiftReportRevisionEntity } from './shift-report-revision.entity';

// Phase 1 chỉ đăng ký persistence, chưa mở API hoặc workflow nghiệp vụ.
@Module({
  providers: [ShiftReportIntegritySubscriber],
  imports: [
    TypeOrmModule.forFeature([
      ShiftReportTemplateEntity,
      ShiftReportEntity,
      ShiftReportRevisionEntity,
    ]),
  ],
})
export class ShiftReportModule {}
