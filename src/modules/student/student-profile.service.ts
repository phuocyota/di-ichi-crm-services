import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { isAdministrator } from 'src/common/branch-scope/administrator';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { BaseService } from 'src/common/sql/base.service';
import { DataSource, In, IsNull } from 'typeorm';
import { AttendanceRecordEntity } from '../attendance-record/attendance-record.entity';
import { AuditLogEntity } from '../audit-log/audit-log.entity';
import { ClassStaffEntity } from '../class-staff/class-staff.entity';
import { DebtScheduleEntity } from '../debt-schedule/debt-schedule.entity';
import { EnrollmentEntity } from '../enrollment/enrollment.entity';
import { FinanceTransactionEntity } from '../finance-transaction/finance-transaction.entity';
import { HomeworkSubmissionEntity } from '../homework-submission/homework-submission.entity';
import { PaymentEntity } from '../payment/payment.entity';
import { ScoreEntity } from '../score/score.entity';
import { StudentCertificateEntity } from '../student-certificate/student-certificate.entity';
import { StudentGuardianEntity } from '../student-guardian/student-guardian.entity';
import { StudentStatusHistoryEntity } from '../student-status-history/student-status-history.entity';
import { UserAccountEntity } from '../user-account/user-account.entity';
import { StudentProfileQueryDto } from './dto/student-operations.dto';
import { StudentEntity } from './student.entity';

@Injectable()
export class StudentProfileService extends BaseService {
  constructor(private readonly dataSource: DataSource) {
    super();
  }

  async getProfile(
    id: string,
    query: StudentProfileQueryDto,
    user: JwtPayload,
  ) {
    // This aggregate includes financial and academic records. Do not expose it through student.read alone.
    if (!isAdministrator(user.userType))
      throw new ForbiddenException('Hồ sơ tổng hợp này dành cho admin.');
    const record = await this.dataSource.getRepository(StudentEntity).findOne({
      where: { id, deletedAt: IsNull() },
      relationLoadStrategy: 'query',
      relations: { branch: true },
    });
    if (!record) throw new NotFoundException('Học viên không tồn tại.');
    const student = record;
    const assignedSaleUser = record.assignedSaleUserId
      ? await this.dataSource.getRepository(UserAccountEntity).findOne({
          where: { id: record.assignedSaleUserId },
          relations: { staff: true },
        })
      : null;
    const identity = {
      student,
      sale: assignedSaleUser
        ? {
            userId: assignedSaleUser.id,
            staffId: assignedSaleUser.staffId,
            name: assignedSaleUser.staff?.name ?? null,
          }
        : null,
    };
    const options = {
      relationLoadStrategy: 'query' as const,
      skip: (query.page - 1) * query.size,
      take: query.size,
      order: { createdAt: 'DESC' as const, id: 'DESC' as const },
    };
    const page = <T>(result: [T[], number]) => ({
      items: result[0],
      total: result[1],
      page: query.page,
      size: query.size,
    });
    switch (query.section) {
      case 'overview': {
        const [guardians, enrollments] = await Promise.all([
          this.dataSource
            .getRepository(StudentGuardianEntity)
            .findAndCount({ ...options, where: { studentId: id } }),
          this.dataSource.getRepository(EnrollmentEntity).findAndCount({
            ...options,
            where: { studentId: id },
            relations: { class: { course: true } },
          }),
        ]);
        const classIds = [
          ...new Set(enrollments[0].map((item) => item.classId)),
        ];
        const staff = classIds.length
          ? await this.dataSource.getRepository(ClassStaffEntity).find({
              where: { classId: In(classIds) },
              relations: { staff: true },
              order: { id: 'ASC' },
            })
          : [];
        return {
          ...identity,
          guardians: page(guardians),
          enrollments: page(enrollments),
          classStaff: staff,
        };
      }
      case 'attendance':
        return {
          ...identity,
          attendance: page(
            await this.dataSource
              .getRepository(AttendanceRecordEntity)
              .findAndCount({
                ...options,
                where: { studentId: id },
                relations: { schedule: { class: true, teacher: true } },
              }),
          ),
        };
      case 'scores':
        return {
          ...identity,
          scores: page(
            await this.dataSource.getRepository(ScoreEntity).findAndCount({
              ...options,
              where: { studentId: id },
              relations: { class: true, teacher: true },
            }),
          ),
        };
      case 'homework':
        return {
          ...identity,
          submissions: page(
            await this.dataSource
              .getRepository(HomeworkSubmissionEntity)
              .findAndCount({
                ...options,
                where: { studentId: id },
                relations: { homework: { class: true } },
              }),
          ),
        };
      case 'tuition': {
        const [transactions, payments, debtSchedules] = await Promise.all([
          this.dataSource.getRepository(FinanceTransactionEntity).findAndCount({
            ...options,
            where: { studentId: id },
            relations: { class: true },
          }),
          this.dataSource.getRepository(PaymentEntity).findAndCount({
            ...options,
            where: { transaction: { studentId: id } },
          }),
          this.dataSource.getRepository(DebtScheduleEntity).findAndCount({
            ...options,
            where: { transaction: { studentId: id } },
          }),
        ]);
        return {
          ...identity,
          transactions: page(transactions),
          payments: page(payments),
          debtSchedules: page(debtSchedules),
        };
      }
      case 'history': {
        const [statuses, activities] = await Promise.all([
          this.dataSource
            .getRepository(StudentStatusHistoryEntity)
            .findAndCount({ ...options, where: { studentId: id } }),
          this.dataSource.getRepository(AuditLogEntity).findAndCount({
            ...options,
            where: { entityType: 'student', entityId: id },
          }),
        ]);
        return {
          ...identity,
          statusHistory: page(statuses),
          activities: page(activities),
        };
      }
      case 'certificates':
        return {
          ...identity,
          certificates: page(
            await this.dataSource
              .getRepository(StudentCertificateEntity)
              .findAndCount({
                ...options,
                where: { studentId: id },
                relations: { course: true, file: true },
              }),
          ),
        };
    }
  }
}
