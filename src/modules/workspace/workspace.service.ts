import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { isUUID } from 'class-validator';
import { isAdministrator } from 'src/common/branch-scope/administrator';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { BaseService } from 'src/common/sql/base.service';
import { DataSource, In, IsNull, Not } from 'typeorm';
import { CRM_ENTITY_MAP as E } from '../entities';
import { PortalRecordEntity } from '../portal/portal-record.entity';
import { PortalAttendanceDto } from '../portal/portal.dto';
import { ScheduleOperationsService } from '../schedule/schedule-operations.service';
import { ScheduleStatus } from '../schedule/schedule.enum';
import { HRM_EMPLOYEE_DRAFT_KIND, WorkspaceRecordEntity } from './workspace-record.entity';
import { WorkspaceNotifyDto, WorkspaceRecordDto } from './workspace.dto';
import { metrics, Row, Snapshot } from './workspace.metrics';

const resources = {
  finance: [
    'student',
    'branch',
    'course',
    'class',
    'staff',
    'financeTransaction',
    'payment',
    'receipt',
    'refund',
    'debtSchedule',
  ],
  reports: [
    'student',
    'studentGuardian',
    'branch',
    'course',
    'class',
    'staff',
    'classStaff',
    'enrollment',
    'schedule',
    'attendanceRecord',
    'score',
    'homework',
    'homeworkSubmission',
    'financeTransaction',
    'payment',
  ],
  marketing: ['student', 'staff', 'branch', 'financeTransaction', 'payment'],
  parents: [
    'student',
    'studentGuardian',
    'branch',
    'class',
    'course',
    'enrollment',
    'financeTransaction',
    'schedule',
    'attendanceRecord',
    'score',
  ],
  staff: [
    'staff',
    'classStaff',
    'class',
    'course',
    'schedule',
    'staffCertificate',
    'branch',
    'room',
    'enrollment',
    'department',
    'position',
    'specialty',
    'student',
    'score',
    'homeworkSubmission',
    'attendanceRecord',
  ],
  schedule: [
    'schedule',
    'class',
    'course',
    'staff',
    'room',
    'branch',
    'enrollment',
    'student',
    'attendanceRecord',
    'homework',
    'classStaff',
    'classRoom',
  ],
} as const;

@Injectable()
export class WorkspaceService extends BaseService {
  constructor(
    private readonly db: DataSource,
    private readonly schedules: ScheduleOperationsService,
  ) {
    super();
  }
  async createSchedules(user: JwtPayload, inputs: Row[]) {
    this.admin(user);
    return this.schedules.createSchedules(inputs, user);
  }
  async notify(user: JwtPayload, dto: WorkspaceNotifyDto) {
    this.admin(user);
    if ([dto.classId, dto.studentId, dto.staffId].filter(Boolean).length !== 1)
      throw new BadRequestException(
        'Chọn một học viên, giáo viên hoặc một lớp',
      );
    if (!dto.title.trim() || !dto.content.trim())
      throw new BadRequestException('Tiêu đề và nội dung là bắt buộc');
    if (
      dto.classId &&
      !(await this.db.getRepository(E.class).existsBy({ id: dto.classId }))
    )
      throw new NotFoundException('Lớp không tồn tại');
    if (
      dto.studentId &&
      !(await this.db.getRepository(E.student).existsBy({ id: dto.studentId }))
    )
      throw new NotFoundException('Học viên không tồn tại');
    const ids = dto.studentId
      ? [dto.studentId]
      : dto.classId
        ? (
            await this.db
              .getRepository(E.enrollment)
              .findBy({ classId: dto.classId, isCurrent: true })
          ).map((e) => e.studentId)
        : [];
    const accounts = dto.staffId
      ? await this.db
          .getRepository(E.userAccount)
          .findBy({ staffId: dto.staffId })
      : ids.length
        ? await this.db
            .getRepository(E.userAccount)
            .findBy({ studentId: In(ids) })
        : [];
    if (!accounts.length)
      throw new BadRequestException(
        'Chưa có tài khoản học viên để nhận thông báo',
      );
    await this.db.transaction(async (m) => {
      await m.getRepository(E.notification).save(
        accounts.map((a) => ({
          userId: a.id,
          type: 'info',
          title: dto.title.trim(),
          content: dto.content.trim(),
          createdBy: user.userId,
        })),
      );
    });
    return { recipientCount: accounts.length, channel: 'in-app' };
  }
  private admin(user: JwtPayload) {
    if (!isAdministrator(user.userType))
      throw new ForbiddenException('Chức năng quản trị dành cho ADMIN');
  }
  async snapshot(user: JwtPayload, area: string) {
    this.admin(user);
    if (!Object.hasOwn(resources, area))
      throw new NotFoundException('Không có màn tổng quan này');
    const keys: readonly (keyof typeof E)[] | undefined =
      resources[area as keyof typeof resources];
    if (!keys) throw new NotFoundException('Không có màn tổng quan này');
    const entries = await Promise.all(
      keys.map(async (key) => {
        const rows = await this.db.getRepository<object>(E[key]).find();
        const records: Row[] = rows.map((row) => ({ ...row }));
        return [key, records.filter((r) => !r.deletedAt)] as const;
      }),
    );
    const data: Snapshot = Object.fromEntries(entries);
    if (area === 'schedule')
      data.portalAttendance = (
        await this.db
          .getRepository(PortalRecordEntity)
          .findBy({ kind: 'attendance' })
      ).map((row) => ({ ...row }));
    const records = await this.db
      .getRepository(WorkspaceRecordEntity)
      .find({
        where: { kind: Not(HRM_EMPLOYEE_DRAFT_KIND) },
        order: { createdAt: 'DESC' },
      });
    const users = ['marketing', 'staff'].includes(area)
      ? await this.db
          .getRepository(E.userAccount)
          .find({ select: { id: true, staffId: true } })
      : [];
    return {
      data,
      records,
      users,
      ...metrics(data),
      generatedAt: new Date().toISOString(),
    };
  }
  async attendance(
    user: JwtPayload,
    scheduleId: string,
    dto: PortalAttendanceDto,
  ) {
    this.admin(user);
    return this.db.transaction(async (m) => {
      const schedule = await m.getRepository(E.schedule).findOne({
        where: { id: scheduleId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!schedule) throw new NotFoundException();
      if (
        !(await m.getRepository(E.enrollment).existsBy({
          classId: schedule.classId,
          studentId: dto.studentId,
          isCurrent: true,
        }))
      )
        throw new BadRequestException('Học viên không thuộc lớp');
      const presence = m.getRepository(E.attendanceRecord);
      const old = await presence.findOneBy({
        scheduleId,
        studentId: dto.studentId,
      });
      if (['present', 'late'].includes(dto.status))
        await presence.save(
          presence.create({
            ...old,
            scheduleId,
            studentId: dto.studentId,
            checkedInAt: old?.checkedInAt || new Date(),
            createdBy: user.userId,
          }),
        );
      else if (old) await presence.delete(old.id);
      const records = m.getRepository(PortalRecordEntity);
      const record = await records.findOneBy({
        kind: 'attendance',
        parentId: scheduleId,
        ownerId: dto.studentId,
      });
      await records.save(
        records.create({
          ...record,
          kind: 'attendance',
          classId: schedule.classId,
          parentId: scheduleId,
          ownerId: dto.studentId,
          content: { status: dto.status },
          createdBy: record?.createdBy || user.userId,
          updatedBy: user.userId,
        }),
      );
      return { scheduleId, ...dto };
    });
  }
  async saveRecord(user: JwtPayload, dto: WorkspaceRecordDto, id?: string) {
    this.admin(user);
    if (!dto.name.trim()) throw new BadRequestException('Tên là bắt buộc');
    if (JSON.stringify(dto.content).length > 32000)
      throw new BadRequestException('Nội dung quá dài');
    if (['teacher-leave', 'staff-kpi', 'staff-attendance'].includes(dto.kind)) {
      const staffId = dto.content.staffId;
      if (
        typeof staffId !== 'string' ||
        !isUUID(staffId) ||
        !(await this.db.getRepository(E.staff).existsBy({ id: staffId }))
      )
        throw new BadRequestException('Cần chọn nhân viên hợp lệ');
    }
    if (dto.kind === 'care') {
      const guardianId = dto.content.guardianId;
      if (typeof guardianId !== 'string' || !isUUID(guardianId))
        throw new BadRequestException('Cần chọn phụ huynh hợp lệ');
      const guardian = await this.db
        .getRepository(E.studentGuardian)
        .findOneBy({ id: guardianId });
      if (!guardian || guardian.studentId !== dto.content.studentId)
        throw new BadRequestException('Phụ huynh và học viên không khớp');
    }
    for (const field of ['budget', 'cost', 'target', 'score']) {
      const value = dto.content[field];
      if (
        value !== undefined &&
        (typeof value !== 'number' || !Number.isFinite(value) || value < 0)
      )
        throw new BadRequestException(`${field} phải là số không âm`);
    }
    return this.db.transaction(async (m) => {
      const repo = m.getRepository(WorkspaceRecordEntity);
      const old = id
        ? await repo.findOne({
            where: { id },
            lock: { mode: 'pessimistic_write' },
          })
        : null;
      if (id && !old) throw new NotFoundException();
      if (old && old.kind !== dto.kind)
        throw new BadRequestException('Không được đổi loại bản ghi');
      const row = await repo.save(
        repo.create({
          ...old,
          ...dto,
          name: dto.name.trim(),
          createdBy: old?.createdBy || user.userId,
          updatedBy: user.userId,
        }),
      );
      await m.getRepository(E.auditLog).save({
        actorUserId: user.userId,
        entityType: 'workspace.record',
        entityId: row.id,
        action: old ? 'update' : 'create',
        beforeData: old ? { ...old } : null,
        afterData: { ...row },
      });
      return row;
    });
  }
  async removeRecord(user: JwtPayload, id: string) {
    this.admin(user);
    return this.db.transaction(async (m) => {
      const repo = m.getRepository(WorkspaceRecordEntity);
      const row = await repo.findOneBy({ id });
      if (!row || row.kind === HRM_EMPLOYEE_DRAFT_KIND) throw new NotFoundException();
      if (['source', 'campaign'].includes(row.kind)) {
        const students = await m
          .getRepository(E.student)
          .find({ select: { id: true, note: true } });
        const field = row.kind === 'source' ? 'sourceId' : 'campaignId';
        const used = students.some((student) => {
          try {
            const value: unknown = JSON.parse(student.note || '{}');
            return (
              !!value &&
              typeof value === 'object' &&
              field in value &&
              (value as Row)[field] === id
            );
          } catch {
            return false;
          }
        });
        if (used)
          throw new ConflictException(
            'Nguồn hoặc chiến dịch đang được gán cho hồ sơ, hãy gỡ liên kết trước khi xóa',
          );
      }
      await repo.delete(id);
      await m.getRepository(E.auditLog).save({
        actorUserId: user.userId,
        entityType: 'workspace.record',
        entityId: id,
        action: 'delete',
        beforeData: { ...row },
      });
      return { id };
    });
  }
  notifications(user: JwtPayload) {
    return this.db.getRepository(E.notification).find({
      where: { userId: user.userId },
      order: { createdAt: 'DESC' },
      take: 100,
    });
  }
  async scheduleAlerts(user: JwtPayload) {
    this.admin(user);
    const classes = (
      await this.db
        .getRepository(E.class)
        .find({ where: { deletedAt: IsNull() }, order: { startDate: 'ASC' } })
    ).filter((c) =>
      ['active', 'upcoming', 'full'].includes(c.status.toLowerCase()),
    );
    if (!classes.length) return [];
    const ids = classes.map((c) => c.id);
    const [weekly, links, schedules, staff, branches] = await Promise.all([
      this.db.getRepository(E.classWeeklySchedule).findBy({ classId: In(ids) }),
      this.db
        .getRepository(E.classStaff)
        .findBy({ classId: In(ids), role: 'teacher' }),
      this.db.getRepository(E.schedule).findBy({ classId: In(ids) }),
      this.db.getRepository(E.staff).findBy({ deletedAt: IsNull() }),
      this.db.getRepository(E.branch).find(),
    ]);
    const available = new Map(
      staff
        .filter(
          (t) =>
            t.type.trim().toUpperCase() === 'TEACHER' &&
            t.status.toLowerCase() === 'active',
        )
        .map((t) => [t.id, t]),
    );
    return classes.flatMap((c) => {
      const hasPlan = Boolean(
        c.plannedSchedule?.weeklySchedule?.length ||
        c.plannedSchedule?.sessions?.length ||
        weekly.some((w) => w.classId === c.id),
      );
      if (!hasPlan) return [];
      const assigned =
        links.some(
          (l) =>
            l.classId === c.id &&
            available.get(l.staffId)?.branchId === c.scopeBranchId,
        ) ||
        schedules.some(
          (s) =>
            s.classId === c.id &&
            s.status !== ScheduleStatus.CANCELLED &&
            !s.cancelledAt &&
            available.get(s.teacherId)?.branchId === c.scopeBranchId,
        );
      if (assigned) return [];
      const branch = branches.find((b) => b.id === c.scopeBranchId);
      return [
        {
          id: 'missing-teacher:' + c.id,
          classId: c.id,
          title: 'Lịch học chưa có giáo viên',
          content: `${c.name} đã có lịch học dự kiến nhưng chưa được phân công giáo viên đang hoạt động.`,
          className: c.name,
          branchName: branch?.name || '',
          plannedSessions: c.plannedSchedule?.sessions?.length || 0,
          startDate: c.startDate,
          endDate: c.endDate,
          targetPath: '/courses?classId=' + encodeURIComponent(c.id),
        },
      ];
    });
  }
  async readNotifications(user: JwtPayload, id?: string) {
    if (id) {
      const row = await this.db
        .getRepository(E.notification)
        .findOneBy({ id, userId: user.userId });
      if (!row) throw new NotFoundException();
    }
    await this.db
      .getRepository(E.notification)
      .update(
        { userId: user.userId, ...(id ? { id } : {}) },
        { readAt: new Date() },
      );
    return { read: true };
  }
}
