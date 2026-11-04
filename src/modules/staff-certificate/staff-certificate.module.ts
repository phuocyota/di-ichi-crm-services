import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ResourceOperationsModule } from 'src/modules/resource-operations.module';
import { StaffCertificateController } from './staff-certificate.controller';
import { StaffCertificateEntity } from './staff-certificate.entity';
import { StaffCertificateService } from './staff-certificate.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([StaffCertificateEntity]),
    ResourceOperationsModule,
  ],
  controllers: [StaffCertificateController],
  providers: [StaffCertificateService],
  exports: [StaffCertificateService],
})
export class StaffCertificateModule {}
