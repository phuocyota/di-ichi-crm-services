import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ResourceOperationsModule } from 'src/modules/resource-operations.module';
import { StudentEntity } from '../student/student.entity';
import { ClassEntity } from '../class/class.entity';
import { CourseEntity } from '../course/course.entity';
import { StaffEntity } from '../staff/staff.entity';
import { StudentGuardianEntity } from '../student-guardian/student-guardian.entity';
import { EnrollmentEntity } from '../enrollment/enrollment.entity';
import { FinanceTransactionEntity } from '../finance-transaction/finance-transaction.entity';
import { PaymentEntity } from '../payment/payment.entity';
import { StudentImportService } from './student-import.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      StudentEntity,
      StudentGuardianEntity,
      EnrollmentEntity,
      FinanceTransactionEntity,
      PaymentEntity,
      ClassEntity,
      CourseEntity,
      StaffEntity,
    ]),
    ResourceOperationsModule,
  ],
  providers: [StudentImportService],
  exports: [StudentImportService],
})
export class StudentImportModule {}
