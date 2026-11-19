import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { hash } from 'bcryptjs';
import { createHash } from 'node:crypto';
import { isAdministrator } from 'src/common/branch-scope/administrator';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { BaseService } from 'src/common/sql/base.service';
import { CrmService } from 'src/crm/crm.service';
import type {
  MutationContext,
  Payload,
  ResourcePolicy,
} from 'src/crm/resource-policy';
import { EntityManager, IsNull } from 'typeorm';
import { CRM_ENTITY_MAP } from '../entities';
import { ScheduleOperationsService } from '../schedule/schedule-operations.service';
import {
  AccountProvisioningService,
  TEACHER_INITIAL_PASSWORD,
} from '../user-account/account-provisioning.service';
import {
  buildClassSchedulePlan,
  ClassSchedulePlan,
} from './class-schedule-plan';
import type {
  ConvertClassPlanDto,
  QuickClassTeacherDto,
} from './dto/create-class.dto';
@Injectable()
export class ClassOperationsService
  extends BaseService
  implements ResourcePolicy
{
  readonly lockOnUpdate = true;
  constructor(
    private readonly crm: CrmService,
    private readonly accounts: AccountProvisioningService,
    private readonly schedules: ScheduleOperationsService,
  ) {
    super();

    crm.registerPolicy('class', this);
  }
  prepareInput(body: Payload, partial: boolean, state: Payload): Payload {
    if (partial) {
      if (body.plannedSchedule !== undefined)
        throw new BadRequestException(
          'Lịch dự kiến được quản lý theo lịch tuần và ngày của lớp',
        );
      return body;
    }
    const weekly = body.weeklySchedule;
    const applyNow = body.scheduleMode === 'actual';
    // Lịch thực tế luôn sinh đủ các buổi từ ngày khai giảng đến ngày kết thúc.
    const repeatUntilEnd = applyNow || body.repeatUntilEnd === true;
    if (repeatUntilEnd && (!Array.isArray(weekly) || !weekly.length))
      throw new BadRequestException(
        applyNow
          ? 'Nhập lịch tuần để tạo lịch học thực tế'
          : 'Nhập lịch tuần để lặp toàn khóa',
      );
    if (applyNow && typeof body.teacherId !== 'string')
      throw new BadRequestException('Chọn giáo viên để tạo lịch học thực tế');
    body = { ...body };
    state.teacherId = body.teacherId;
    delete body.weeklySchedule;
    delete body.repeatUntilEnd;
    delete body.plannedSchedule;
    delete body.scheduleMode;
    delete body.teacherId;
    state.weekly = weekly;
    state.repeatUntilEnd = repeatUntilEnd;
    state.applyNow = applyNow;
    return body;
  }
  async afterCreate(ctx: MutationContext) {
    const { manager, data, user, record: saved, state } = ctx;
    const weekly = state.weekly;
    const repeatUntilEnd = state.repeatUntilEnd === true;
    const teacherId =
      typeof state.teacherId === 'string' ? state.teacherId : null;
    const applyNow = state.applyNow === true;
    if (teacherId && !isAdministrator(user.userType))
      throw new ForbiddenException(
        'Chỉ quản trị được phân công giáo viên khi tạo lớp',
      );
    if (teacherId)
      await this.schedules.lockScheduleResources(manager, {
        classId: saved.id,
        teacherId,
      });
    const repo = this.crm.getRepository(manager, 'class');
    if (Array.isArray(weekly)) {
      const scheduleDef = this.crm.getDefinition('classWeeklySchedule');
      const slots: Payload[] = [];
      for (const input of weekly) {
        if (!input || typeof input !== 'object' || Array.isArray(input))
          throw new BadRequestException('Buổi học không hợp lệ');
        const slot = await this.crm.prepareInput(
          scheduleDef,
          { ...(input as Payload), classId: saved.id },
          false,
          {},
        );
        await this.crm.ensureForeignKeys(manager, scheduleDef, slot);
        await this.crm.beforeSave({
          manager,
          definition: scheduleDef,
          data: slot,
          user,
          state: {},
        });
        if (
          slots.some(
            (other) =>
              other.weekday === slot.weekday &&
              String(slot.startTime) < String(other.endTime) &&
              String(slot.endTime) > String(other.startTime),
          )
        )
          throw new BadRequestException(
            'Các khung giờ học trong cùng ngày không được trùng nhau',
          );
        slots.push(slot);
        const schedules = this.crm.getRepository(manager, scheduleDef.name);
        await schedules.save(
          schedules.create({ ...slot, createdBy: user.userId }),
        );
      }
      saved.plannedSchedule = buildClassSchedulePlan(
        slots.map((slot) => ({
          weekday: Number(slot.weekday),
          startTime: String(slot.startTime),
          endTime: String(slot.endTime),
        })),
        String(data.startDate),
        String(data.endDate),
        repeatUntilEnd,
      );
      await repo.update(String(saved.id), {
        plannedSchedule: saved.plannedSchedule,
      });
    }
    if (!teacherId) return;
    const branchId = (
      await manager
        .getRepository(CRM_ENTITY_MAP.class)
        .findOneByOrFail({ id: String(saved.id) })
    ).scopeBranchId;
    if (!branchId)
      throw new BadRequestException('Lớp chưa có cơ sở quản lý hợp lệ');
    await this.assertClassTeacher(manager, teacherId, branchId);
    await this.assignMainTeacher(
      manager,
      String(saved.id),
      teacherId,
      branchId,
      user,
    );
    if (applyNow)
      await this.createClassSessions(manager, {
        classId: String(saved.id),
        branchId,
        teacherId,
        roomId: null,
        sessions: (saved.plannedSchedule as ClassSchedulePlan).sessions,
        user,
      });
  }
  /** Giáo viên phải đang hoạt động và thuộc cơ sở của lớp. */
  private async assertClassTeacher(
    manager: EntityManager,
    teacherId: string,
    branchId: string,
  ) {
    const teacher = await manager
      .getRepository(CRM_ENTITY_MAP.staff)
      .findOneBy({ id: teacherId, deletedAt: IsNull() });
    if (
      !teacher ||
      teacher.branchId !== branchId ||
      teacher.type.trim().toUpperCase() !== 'TEACHER' ||
      teacher.status.toLowerCase() !== 'active'
    )
      throw new BadRequestException(
        'Chọn giáo viên đang hoạt động tại cơ sở của lớp',
      );
  }
  /** Mỗi lớp có đúng một giáo viên chính: phân công mới sẽ thay giáo viên cũ. */
  private async assignMainTeacher(
    manager: EntityManager,
    classId: string,
    teacherId: string,
    branchId: string,
    user: JwtPayload,
  ) {
    const links = manager.getRepository(CRM_ENTITY_MAP.classStaff);
    const previous = await links.findBy({ classId, role: 'teacher' });
    const replaced = previous.filter((link) => link.staffId !== teacherId);
    if (replaced.length) await links.remove(replaced);
    let link = await links.findOneBy({ classId, staffId: teacherId });
    if (!link)
      link = await links.save(
        links.create({
          classId,
          staffId: teacherId,
          role: 'teacher',
          scopeBranchId: branchId,
          createdBy: user.userId,
        }),
      );
    else if (link.role !== 'teacher') {
      link.role = 'teacher';
      link.updatedBy = user.userId;
      link = await links.save(link);
    }
    return link;
  }
  /** Caller must hold the teacher/room/class locks in lockScheduleResources order. */
  private async createClassSessions(
    manager: EntityManager,
    input: {
      classId: string;
      branchId: string;
      teacherId: string;
      roomId: string | null;
      sessions: Array<{ startAt: string; endAt: string }>;
      user: JwtPayload;
    },
  ) {
    const schedules = manager.getRepository(CRM_ENTITY_MAP.schedule);
    let created = 0;
    for (const slot of input.sessions) {
      const payload = {
        classId: input.classId,
        teacherId: input.teacherId,
        roomId: input.roomId,
        branchId: input.branchId,
        startAt: slot.startAt,
        endAt: slot.endAt,
        status: 'upcoming',
      };
      await this.schedules.assertScheduleAvailable(manager, payload);
      await schedules.save(
        schedules.create({
          ...payload,
          scopeBranchId: input.branchId,
          startAt: new Date(slot.startAt),
          endAt: new Date(slot.endAt),
          status:
            'upcoming' as import('src/modules/schedule/schedule.enum').ScheduleStatus,
          createdBy: input.user.userId,
        }),
      );
      created++;
    }
    return created;
  }
  beforeUpdate(ctx: MutationContext) {
    const { data, record } = ctx;
    if (
      record.plannedSchedule &&
      (data.startDate !== undefined || data.endDate !== undefined)
    ) {
      const previousPlan = record.plannedSchedule as ClassSchedulePlan;
      data.plannedSchedule = buildClassSchedulePlan(
        previousPlan.weeklySchedule,
        String(data.startDate ?? record.startDate),
        String(data.endDate ?? record.endDate),
        previousPlan.repeatUntilEnd,
      );
    }
  }
  async createClassTeacher(
    classId: string,
    dto: QuickClassTeacherDto,
    user: JwtPayload,
  ) {
    if (!isAdministrator(user.userType))
      throw new ForbiddenException('Chỉ quản trị được tạo giáo viên tại lớp');
    const email = this.accounts.accountEmail(dto.email);
    const passwordHash = await hash(TEACHER_INITIAL_PASSWORD, 12);
    return this.crm.execute(async (manager) => {
      const cls = await manager.getRepository(CRM_ENTITY_MAP.class).findOne({
        where: { id: classId, deletedAt: IsNull() },
        lock: { mode: 'pessimistic_write' },
      });
      if (!cls) throw new NotFoundException('Không tìm thấy lớp học');
      const branchId = cls.scopeBranchId;
      if (!branchId)
        throw new BadRequestException('Lớp chưa có cơ sở quản lý hợp lệ');
      const branch = await manager
        .getRepository(CRM_ENTITY_MAP.branch)
        .findOneBy({ id: branchId });
      if (branch?.status.toLowerCase() !== 'active')
        throw new BadRequestException('Cơ sở của lớp không hoạt động');
      const repo = manager.getRepository(CRM_ENTITY_MAP.staff);
      let teacher = await repo.findOneBy({ id: dto.requestId });
      const isNewTeacher = !teacher;
      const name = dto.name.trim(),
        code = dto.code?.trim();
      if (!name) throw new BadRequestException('Nhập họ tên giáo viên');
      if (teacher) {
        if (
          teacher.createdBy !== user.userId ||
          teacher.branchId !== branchId ||
          teacher.type !== 'TEACHER' ||
          teacher.name !== name ||
          teacher.email !== email ||
          (code && teacher.code !== code)
        )
          throw new ConflictException(
            'Yêu cầu tạo giáo viên đã được sử dụng. Vui lòng tải lại danh sách.',
          );
      } else {
        await this.accounts.assertAccountEmailAvailable(manager, email);
        teacher = await repo.save(
          repo.create({
            id: dto.requestId,
            code:
              code ||
              'GV-' +
                dto.requestId.replace(/-/g, '').slice(0, 12).toUpperCase(),
            name,
            branchId,
            type: 'TEACHER',
            status: 'active',
            phone: dto.phone?.trim() || null,
            email,
            scopeBranchId: branchId,
            createdBy: user.userId,
          }),
        );
      }
      const account = await manager
        .getRepository(CRM_ENTITY_MAP.userAccount)
        .findOneBy({ staffId: teacher.id });
      if (!account) {
        if (!isNewTeacher)
          await this.accounts.assertAccountEmailAvailable(manager, email);
        await this.accounts.createLinkedAccount(
          manager,
          { staffId: teacher.id },
          { email, passwordHash },
          user,
          branchId,
        );
      }
      const links = manager.getRepository(CRM_ENTITY_MAP.classStaff);
      const assignment = dto.assignToClass
        ? await this.assignMainTeacher(
            manager,
            classId,
            teacher.id,
            branchId,
            user,
          )
        : await links.findOneBy({
            classId,
            staffId: teacher.id,
            role: 'teacher',
          });
      return {
        teacher: this.crm.toResponse(
          this.crm.getDefinition('staff'),
          teacher as unknown as Payload,
        ),
        assignment: assignment
          ? {
              id: assignment.id,
              classId,
              staffId: teacher.id,
              role: assignment.role,
            }
          : null,
        classId,
      };
    });
  }
  private async classPlanPreview(manager: EntityManager, id: string) {
    const cls = await manager
      .getRepository(CRM_ENTITY_MAP.class)
      .findOneBy({ id, deletedAt: IsNull() });
    if (!cls) throw new NotFoundException('Không tìm thấy lớp học');
    const plan = cls.plannedSchedule;
    if (!plan?.sessions?.length)
      throw new BadRequestException(
        'Lớp chưa có các buổi học dự kiến được lưu',
      );
    const actual = await manager
      .getRepository(CRM_ENTITY_MAP.schedule)
      .findBy({ classId: id });
    const byTime = new Map(
      actual.map((s) => [
        s.startAt.toISOString() + '|' + s.endAt.toISOString(),
        s,
      ]),
    );
    const sessions = plan.sessions.map((s) => {
      const existing = byTime.get(s.startAt + '|' + s.endAt);
      return {
        ...s,
        existingScheduleId: existing?.id || null,
        existingStatus: existing?.status || null,
      };
    });
    return {
      classId: id,
      className: cls.name,
      branchId: cls.scopeBranchId,
      planKey: createHash('sha256').update(JSON.stringify(plan)).digest('hex'),
      sessions,
      total: sessions.length,
      existing: sessions.filter((s) => s.existingScheduleId).length,
      pending: sessions.filter((s) => !s.existingScheduleId).length,
    };
  }
  previewClassPlan(id: string, user: JwtPayload) {
    if (!isAdministrator(user.userType))
      throw new ForbiddenException('Chỉ quản trị được chuyển lịch dự kiến');
    return this.classPlanPreview(this.crm.manager, id);
  }
  async convertClassPlan(
    id: string,
    dto: ConvertClassPlanDto,
    user: JwtPayload,
  ) {
    if (!isAdministrator(user.userType))
      throw new ForbiddenException('Chỉ quản trị được chuyển lịch dự kiến');
    return this.crm.execute(async (manager) => {
      await this.schedules.lockScheduleResources(manager, {
        classId: id,
        teacherId: dto.teacherId,
        roomId: dto.roomId,
      });
      const preview = await this.classPlanPreview(manager, id);
      if (preview.planKey !== dto.planKey)
        throw new ConflictException(
          'Lịch dự kiến đã thay đổi. Tải lại bản xem trước rồi xác nhận.',
        );
      const branchId = preview.branchId;
      if (!branchId)
        throw new BadRequestException('Lớp chưa có cơ sở quản lý hợp lệ');
      await this.assertClassTeacher(manager, dto.teacherId, branchId);
      if (dto.roomId) {
        const room = await manager
          .getRepository(CRM_ENTITY_MAP.room)
          .findOneBy({ id: dto.roomId });
        if (
          !room ||
          room.branchId !== branchId ||
          room.status.toLowerCase() !== 'active'
        )
          throw new BadRequestException(
            'Chọn phòng đang hoạt động tại cơ sở của lớp',
          );
      }
      const created = await this.createClassSessions(manager, {
        classId: id,
        branchId,
        teacherId: dto.teacherId,
        roomId: dto.roomId || null,
        sessions: preview.sessions.filter((slot) => !slot.existingScheduleId),
        user,
      });
      if (created) {
        await this.assignMainTeacher(
          manager,
          id,
          dto.teacherId,
          branchId,
          user,
        );
        if (dto.roomId) {
          const rooms = manager.getRepository(CRM_ENTITY_MAP.classRoom);
          if (!(await rooms.existsBy({ classId: id, roomId: dto.roomId })))
            await rooms.save(
              rooms.create({
                classId: id,
                roomId: dto.roomId,
                scopeBranchId: branchId,
                createdBy: user.userId,
              }),
            );
        }
      }
      return {
        classId: id,
        total: preview.total,
        created,
        alreadyExisting: preview.existing,
      };
    });
  }
}
