import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import { isUUID } from 'class-validator';
import { BaseService } from 'src/common/sql/base.service';
import { EntityManager, In } from 'typeorm';
import { randomUUID } from 'node:crypto';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { StaffEntity } from '../staff/staff.entity';
import { ClassEntity } from '../class/class.entity';
import { WorkRosterDto } from './work-roster.dto';
import { vnDate } from './work-shift-time';

const dateValid = (v: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(v) &&
  Number.isFinite(Date.parse(v)) &&
  new Date(v).toISOString().slice(0, 10) === v;
const timeValid = (v: string) => /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
export type WorkRosterSnapshot = WorkRosterDto & { audit: unknown[] };
export const emptyRoster = (): WorkRosterSnapshot => ({
  assignments: [],
  attendance: [],
  preferences: [],
  audit: [],
});
@Injectable()
export class WorkRosterService extends BaseService {
  async prepare(
    manager: EntityManager,
    user: JwtPayload,
    dto: WorkRosterDto,
    before: WorkRosterSnapshot,
    shifts: { id: string }[],
    auditAction = 'Cập nhật phân lịch / chấm công',
    /** `selfAssignmentId`: lịch mà luồng tự chấm công của server đang ghi bản ghi `self`. */
    /** `branchId`: cơ sở của roster (super_hrm phân lịch cơ sở khác cơ sở của tài khoản). */
    options: { selfAssignmentId?: string; branchId?: string } = {},
  ): Promise<WorkRosterSnapshot> {
    const branchId = options.branchId ?? user.branchId!;
    const fail = () => {
      throw new BadRequestException('Phân lịch hoặc chấm công không hợp lệ.');
    };
    const ids = new Set<string>(),
      people = new Set<string>(),
      classes = new Set<string>();
    const shiftIds = new Set(shifts.map((shift) => shift.id));
    for (const a of dto.assignments) {
      if (
        typeof a.id !== 'string' ||
        !isUUID(a.id) ||
        ids.has(a.id) ||
        a.branchId !== branchId ||
        typeof a.personId !== 'string' ||
        !isUUID(a.personId) ||
        !['teacher', 'employee'].includes(String(a.kind)) ||
        !dateValid(a.date) ||
        !timeValid(a.start) ||
        !timeValid(a.end) ||
        a.start >= a.end
      )
        fail();
      ids.add(a.id);
      people.add(a.personId);
      if (a.kind === 'teacher') {
        if (typeof a.classId !== 'string' || !isUUID(a.classId)) fail();
        classes.add(a.classId as string);
      } else if (
        !['cskh', 'sale'].includes(a.employeeType || '') ||
        !a.shiftId ||
        !shiftIds.has(a.shiftId)
      ) {
        throw new BadRequestException(
          'Chọn loại nhân viên và ca làm hợp lệ của cơ sở.',
        );
      }
    }
    const staff = people.size
      ? await manager
          .getRepository(StaffEntity)
          .findBy({ id: In([...people]), branchId })
      : [];
    if (staff.length !== people.size || staff.some((s) => s.deletedAt)) fail();
    for (const a of dto.assignments) {
      const person = staff.find((s) => s.id === a.personId)!;
      if ((a.kind === 'teacher') !== (person.type === 'TEACHER')) fail();
      if (
        a.kind === 'employee' &&
        ['ADMIN', 'SUPER_ADMIN', 'STUDENT'].includes(person.type)
      )
        fail();
      a.personName = person.name;
      a.catalogSource = 'api';
      if (
        a.kind === 'teacher' &&
        (!Number.isInteger(a.periods) ||
          Number(a.periods) < 1 ||
          Number(a.periods) > 12)
      )
        fail();
      if (a.kind === 'employee') {
        const date = new Date(`${a.date}T00:00:00Z`);
        date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
        const start = date.toISOString().slice(0, 10);
        date.setUTCDate(date.getUTCDate() + 6);
        const end = date.toISOString().slice(0, 10);
        if (
          new Set(
            dto.assignments
              .filter(
                (b) =>
                  b.personId === a.personId &&
                  String(b.date) >= start &&
                  String(b.date) <= end,
              )
              .map((b) => b.date),
          ).size > 6
        )
          throw new BadRequestException(
            'Nhân viên cần ít nhất một ngày OFF mỗi tuần.',
          );
      }
    }
    const classRows = classes.size
      ? await manager
          .getRepository(ClassEntity)
          .findBy({ id: In([...classes]), scopeBranchId: branchId })
      : [];
    if (classRows.length !== classes.size || classRows.some((c) => c.deletedAt))
      fail();
    for (let i = 0; i < dto.assignments.length; i++) {
      const a = dto.assignments[i];
      for (const b of dto.assignments.slice(i + 1)) {
        if (
          a.date === b.date &&
          String(a.start) < String(b.end) &&
          String(a.end) > String(b.start) &&
          (a.personId === b.personId ||
            (a.kind === 'teacher' &&
              b.kind === 'teacher' &&
              a.classId === b.classId))
        )
          throw new ConflictException('Nhân sự hoặc lớp đã có lịch trùng giờ.');
      }
    }
    const attendanceIds = new Set();
    const previousAttendance = new Map(
      (Array.isArray(before.attendance) ? before.attendance : []).map((r) => [
        r.assignmentId,
        r,
      ]),
    );
    const previousAssignments = new Map(
      (Array.isArray(before.assignments) ? before.assignments : []).map((a) => [
        a.id,
        a,
      ]),
    );
    const sameValue = (a: unknown, b: unknown) => (a || null) === (b || null);
    for (const r of dto.attendance) {
      if (
        !ids.has(String(r.assignmentId)) ||
        attendanceIds.has(r.assignmentId) ||
        !['admin', 'self'].includes(r.source)
      )
        fail();
      attendanceIds.add(r.assignmentId);
      const assignment = dto.assignments.find((a) => a.id === r.assignmentId)!;
      if (r.source === 'admin') {
        if (
          !r.note?.trim() ||
          (!r.checkIn && !r.checkOut) ||
          (!r.checkIn && r.checkOut)
        )
          fail();
        // Ảnh check-in chỉ do server gán: admin được giữ ảnh cũ (kể cả khi đổi bản ghi self
        // sang admin) hoặc bỏ trống, không được gắn ảnh khác.
        if (
          r.checkInPhotoId &&
          r.checkInPhotoId !==
            previousAttendance.get(r.assignmentId)?.checkInPhotoId
        )
          fail();
      } else {
        // Bản ghi tự chấm công do server sở hữu: chỉ luồng tự chấm công được tạo/sửa,
        // các lần lưu của admin phải giữ nguyên hoặc thay bằng bản ghi nguồn admin.
        if (assignment.kind !== 'employee' || !r.checkIn) fail();
        if (options.selfAssignmentId !== r.assignmentId) {
          const previous = previousAttendance.get(r.assignmentId);
          const previousAssignment = previousAssignments.get(r.assignmentId);
          if (
            previous?.source !== 'self' ||
            !sameValue(previous.checkIn, r.checkIn) ||
            !sameValue(previous.checkOut, r.checkOut) ||
            !sameValue(previous.note, r.note) ||
            !sameValue(previous.checkInPhotoId, r.checkInPhotoId) ||
            previousAssignment?.personId !== assignment.personId ||
            previousAssignment?.date !== assignment.date
          )
            fail();
        }
      }
      for (const key of ['checkIn', 'checkOut'] as const)
        if (
          r[key] != null &&
          r[key] !== '' &&
          (typeof r[key] !== 'string' || !Number.isFinite(Date.parse(r[key])))
        )
          fail();
      for (const timestamp of [r.checkIn, r.checkOut]) {
        if (!timestamp) continue;
        const ms = Date.parse(timestamp);
        if (ms > Date.now() || vnDate(ms) !== assignment.date)
          throw new BadRequestException(
            'Giờ chấm công phải cùng ngày phân lịch và không ở tương lai.',
          );
      }
      if (
        typeof r.checkIn === 'string' &&
        r.checkIn &&
        typeof r.checkOut === 'string' &&
        r.checkOut &&
        Date.parse(r.checkOut) <= Date.parse(r.checkIn)
      )
        fail();
    }
    const preferenceIds = new Set();
    for (const p of dto.preferences) {
      const key = `${typeof p.personId === 'string' ? p.personId : ''}:${typeof p.date === 'string' ? p.date : ''}`;
      if (
        p.branchId !== branchId ||
        p.shiftId !== 'OFF' ||
        !dateValid(p.date) ||
        typeof p.personId !== 'string' ||
        !isUUID(p.personId) ||
        preferenceIds.has(key) ||
        dto.assignments.some(
          (a) => a.personId === p.personId && a.date === p.date,
        )
      )
        fail();
      preferenceIds.add(key);
      if (
        !people.has(p.personId) &&
        !(await manager
          .getRepository(StaffEntity)
          .existsBy({ id: p.personId, branchId }))
      )
        fail();
    }
    const audit = [
      ...(Array.isArray(before.audit) ? before.audit : []),
      {
        id: randomUUID(),
        at: new Date().toISOString(),
        actor: user.userId,
        action: auditAction,
      },
    ].slice(-200);
    return {
      assignments: dto.assignments,
      attendance: dto.attendance,
      preferences: dto.preferences,
      audit,
    };
  }
}
