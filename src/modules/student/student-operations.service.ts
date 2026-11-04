import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { isAdministrator } from 'src/common/branch-scope/administrator';
import { StudentStatus } from 'src/common/enum/student-status.enum';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { BaseService } from 'src/common/sql/base.service';
import { DataSource, EntityManager, IsNull } from 'typeorm';
import { AuditLogEntity } from '../audit-log/audit-log.entity';
import { ClassEntity } from '../class/class.entity';
import { EnrollmentEntity } from '../enrollment/enrollment.entity';
import { StudentStatusHistoryEntity } from '../student-status-history/student-status-history.entity';
import {
  ExtendStudentEnrollmentDto,
  StudentStatusActionDto,
  TransferStudentClassDto,
} from './dto/student-operations.dto';
import { StudentEntity } from './student.entity';

@Injectable()
export class StudentOperationsService extends BaseService {
  constructor(private readonly dataSource: DataSource) {
    super();
  }

  private requireAdmin(user: JwtPayload) {
    if (!isAdministrator(user.userType))
      throw new ForbiddenException(
        'Chỉ admin được thực hiện nghiệp vụ học viên.',
      );
  }

  private today() {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Bangkok',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  }

  private async lockStudent(manager: EntityManager, id: string) {
    const student = await manager.getRepository(StudentEntity).findOne({
      where: { id, deletedAt: IsNull() },
      lock: { mode: 'pessimistic_write' },
    });
    if (!student) throw new NotFoundException('Học viên không tồn tại.');
    return student;
  }

  private async validateDate(
    manager: EntityManager,
    studentId: string,
    date: string,
  ) {
    if (date > this.today())
      throw new BadRequestException(
        'Nghiệp vụ có hiệu lực ngay; ngày có hiệu lực không được ở tương lai.',
      );
    const latest = await manager
      .getRepository(StudentStatusHistoryEntity)
      .findOne({ where: { studentId }, order: { createdAt: 'DESC' } });
    if (latest?.fromDate && date < latest.fromDate)
      throw new ConflictException(
        'Ngày có hiệu lực không được trước lần thay đổi trạng thái gần nhất.',
      );
  }

  private audit(
    manager: EntityManager,
    studentId: string,
    action: string,
    user: JwtPayload,
    reason: string,
    beforeData: Record<string, unknown>,
    afterData: Record<string, unknown>,
  ) {
    const repo = manager.getRepository(AuditLogEntity);
    return repo.save(
      repo.create({
        entityType: 'student',
        entityId: studentId,
        action,
        actorUserId: user.userId,
        createdBy: user.userId,
        note: reason,
        beforeData,
        afterData,
      }),
    );
  }

  changeStatus(
    id: string,
    action: 'reserve' | 'stop',
    dto: StudentStatusActionDto,
    user: JwtPayload,
  ) {
    this.requireAdmin(user);
    return this.dataSource.transaction(async (manager) => {
      const student = await this.lockStudent(manager, id);
      await this.validateDate(manager, id, dto.effectiveDate);
      const allowed =
        action === 'reserve'
          ? [StudentStatus.ACTIVE]
          : [StudentStatus.ACTIVE, StudentStatus.RESERVED];
      if (!allowed.includes(student.status))
        throw new ConflictException(
          'Trạng thái học viên không phù hợp với thao tác.',
        );
      const before = { ...student };
      const enrollments = await manager
        .getRepository(EnrollmentEntity)
        .find({ where: { studentId: id, isCurrent: true } });
      for (const enrollment of enrollments) {
        if (dto.effectiveDate < enrollment.enrolledAt)
          throw new BadRequestException(
            'Ngày có hiệu lực không được trước ngày ghi danh.',
          );
        enrollment.status = action === 'reserve' ? 'reserved' : 'stopped';
        enrollment.reason = dto.reason;
        enrollment.updatedBy = user.userId;
        if (action === 'stop') {
          enrollment.isCurrent = false;
          enrollment.endedAt = dto.effectiveDate;
        }
      }
      if (enrollments.length)
        await manager.getRepository(EnrollmentEntity).save(enrollments);
      student.status =
        action === 'reserve' ? StudentStatus.RESERVED : StudentStatus.STOPPED;
      student.updatedBy = user.userId;
      await manager.getRepository(StudentEntity).save(student);
      const historyRepo = manager.getRepository(StudentStatusHistoryEntity);
      const history = await historyRepo.save(
        historyRepo.create({
          studentId: id,
          fromStatus: before.status,
          toStatus: student.status,
          fromDate: dto.effectiveDate,
          reason: dto.reason,
          actorId: user.userId,
          createdBy: user.userId,
        }),
      );
      const audit = await this.audit(
        manager,
        id,
        action,
        user,
        dto.reason,
        before,
        { ...student, enrollmentIds: enrollments.map((item) => item.id) },
      );
      return { student, enrollments, historyId: history.id, auditId: audit.id };
    });
  }

  transfer(id: string, dto: TransferStudentClassDto, user: JwtPayload) {
    this.requireAdmin(user);
    return this.dataSource.transaction(async (manager) => {
      const student = await this.lockStudent(manager, id);
      if (student.status !== StudentStatus.ACTIVE)
        throw new ConflictException('Chỉ chuyển lớp cho học viên đang học.');
      await this.validateDate(manager, id, dto.effectiveDate);
      const enrollmentRepo = manager.getRepository(EnrollmentEntity);
      const source = await enrollmentRepo.findOne({
        where: {
          id: dto.enrollmentId,
          studentId: id,
          isCurrent: true,
          status: 'active',
        },
        lock: { mode: 'pessimistic_write' },
      });
      if (!source)
        throw new NotFoundException(
          'Không tìm thấy ghi danh đang học của học viên.',
        );
      if (source.classId === dto.targetClassId)
        throw new BadRequestException('Lớp đích phải khác lớp hiện tại.');
      if (dto.effectiveDate < source.enrolledAt)
        throw new BadRequestException(
          'Ngày chuyển không được trước ngày ghi danh.',
        );
      const classRepo = manager.getRepository(ClassEntity);
      // Serialize capacity checks for concurrent transfers into the same class.
      const target = await classRepo.findOne({
        where: { id: dto.targetClassId, deletedAt: IsNull() },
        lock: { mode: 'pessimistic_write' },
      });
      const sourceClass = await classRepo.findOne({
        where: { id: source.classId, deletedAt: IsNull() },
      });
      if (!target || !sourceClass)
        throw new NotFoundException('Lớp học không tồn tại.');
      if (
        !['active', 'upcoming'].includes(target.status.toLowerCase()) ||
        target.endDate < dto.effectiveDate
      )
        throw new ConflictException('Lớp đích không còn nhận học viên.');
      if (target.courseId !== sourceClass.courseId)
        throw new ConflictException('Chuyển lớp phải trong cùng khóa học.');
      const classIds = [source.classId, target.id];
      // Class has no branch_id: branch membership is inferred from its existing rooms/staff/schedules.
      const targetBranches = await manager.query<Array<{ branch_id: string }>>(
        `
        SELECT DISTINCT branch_id FROM (
          SELECT room.branch_id FROM class_room link JOIN room ON room.id = link.room_id WHERE link.class_id = $1
          UNION SELECT staff.branch_id FROM class_staff link JOIN staff ON staff.id = link.staff_id WHERE link.class_id = $1
          UNION SELECT branch_id FROM schedule WHERE class_id = $1
        ) branches`,
        [target.id],
      );
      if (
        !targetBranches.some((item) => item.branch_id === student.branchId) ||
        targetBranches.some((item) => item.branch_id !== student.branchId)
      )
        throw new ConflictException(
          'Lớp đích phải xác định được cùng cơ sở với học viên.',
        );
      if (
        await enrollmentRepo.exists({
          where: { studentId: id, classId: target.id, isCurrent: true },
        })
      )
        throw new ConflictException('Học viên đã có ghi danh tại lớp đích.');
      const occupied = await enrollmentRepo.count({
        where: { classId: target.id, isCurrent: true },
      });
      if (target.maxSize <= 0 || occupied >= target.maxSize)
        throw new ConflictException('Lớp đích đã đủ sĩ số.');
      const before = { ...source };
      source.isCurrent = false;
      source.status = 'transferred';
      source.endedAt = dto.effectiveDate;
      source.reason = dto.reason;
      source.updatedBy = user.userId;
      await enrollmentRepo.save(source);
      const destination = await enrollmentRepo.save(
        enrollmentRepo.create({
          studentId: id,
          classId: target.id,
          enrolledAt: dto.effectiveDate,
          expiresAt: source.expiresAt ?? null,
          status: 'active',
          isCurrent: true,
          reason: dto.reason,
          createdBy: user.userId,
        }),
      );
      const audit = await this.audit(
        manager,
        id,
        'transfer_class',
        user,
        dto.reason,
        before,
        { ...destination, classIds },
      );
      return { source, destination, auditId: audit.id };
    });
  }

  extend(id: string, dto: ExtendStudentEnrollmentDto, user: JwtPayload) {
    this.requireAdmin(user);
    return this.dataSource.transaction(async (manager) => {
      const student = await this.lockStudent(manager, id);
      if (
        ![StudentStatus.ACTIVE, StudentStatus.RESERVED].includes(student.status)
      )
        throw new ConflictException(
          'Không thể gia hạn cho học viên chưa học hoặc đã nghỉ.',
        );
      const repo = manager.getRepository(EnrollmentEntity);
      const enrollment = await repo.findOne({
        where: { id: dto.enrollmentId, studentId: id, isCurrent: true },
        lock: { mode: 'pessimistic_write' },
      });
      if (!enrollment)
        throw new NotFoundException('Không tìm thấy ghi danh hiện tại.');
      const classroom = await manager
        .getRepository(ClassEntity)
        .findOne({ where: { id: enrollment.classId, deletedAt: IsNull() } });
      if (!classroom) throw new NotFoundException('Lớp học không tồn tại.');
      const previousExpiry = enrollment.expiresAt ?? classroom.endDate;
      if (
        dto.expiresAt <= previousExpiry ||
        dto.expiresAt <= this.today() ||
        dto.expiresAt < enrollment.enrolledAt
      )
        throw new BadRequestException(
          'Hạn mới phải sau hạn hiện tại và sau hôm nay.',
        );
      const before = { ...enrollment };
      enrollment.expiresAt = dto.expiresAt;
      enrollment.updatedBy = user.userId;
      await repo.save(enrollment);
      const audit = await this.audit(
        manager,
        id,
        'extend_enrollment',
        user,
        dto.reason,
        before,
        { ...enrollment },
      );
      return { enrollment, previousExpiry, auditId: audit.id };
    });
  }
}
