import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ResourceOperationsModule } from 'src/modules/resource-operations.module';
import { StudentCertificateController } from './student-certificate.controller';
import { StudentCertificateEntity } from './student-certificate.entity';
import { StudentCertificateService } from './student-certificate.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([StudentCertificateEntity]),
    ResourceOperationsModule,
  ],
  controllers: [StudentCertificateController],
  providers: [StudentCertificateService],
  exports: [StudentCertificateService],
})
export class StudentCertificateModule {}
