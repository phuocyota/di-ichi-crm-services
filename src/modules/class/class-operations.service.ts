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
    const repeatUntilEnd = body.repeatUntilEnd === true;
    if (repeatUntilEnd && (!Array.isArray(weekly) || !weekly.length))
      throw new BadRequestException('Nhập lịch tuần để lặp toàn khóa');
    body = { ...body };
    delete body.weeklySchedule;
    delete body.repeatUntilEnd;
    delete body.plannedSchedule;
    state.weekly = weekly;
    state.repeatUntilEnd = repeatUntilEnd;
    return body;
  }
  async afterCreate(ctx: MutationContext) {
    const { manager, data, user, record: saved, state } = ctx;
    const weekly = state.weekly;
    const repeatUntilEnd = state.repeatUntilEnd === true;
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
      let assignment = await links.findOneBy({
        classId,
        staffId: teacher.id,
        role: 'teacher',
      });
      if (dto.assignToClass && !assignment)
        assignment = await links.save(
          links.create({
            classId,
            staffId: teacher.id,
            role: 'teacher',
            scopeBranchId: branchId,
            createdBy: user.userId,
          }),
        );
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
      const teacher = await manager
        .getRepository(CRM_ENTITY_MAP.staff)
        .findOneBy({ id: dto.teacherId, deletedAt: IsNull() });
      if (
        !teacher ||
        teacher.branchId !== branchId ||
        teacher.type.trim().toUpperCase() !== 'TEACHER' ||
        teacher.status.toLowerCase() !== 'active'
      )
        throw new BadRequestException(
          'Chọn giáo viên đang hoạt động tại cơ sở của lớp',
        );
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
      const schedules = manager.getRepository(CRM_ENTITY_MAP.schedule);
      let created = 0;
      for (const slot of preview.sessions) {
        if (slot.existingScheduleId) continue;
        const payload = {
          classId: id,
          teacherId: dto.teacherId,
          roomId: dto.roomId || null,
          branchId,
          startAt: slot.startAt,
          endAt: slot.endAt,
          status: 'upcoming',
        };
        await this.schedules.assertScheduleAvailable(manager, payload);
        const entity = schedules.create({
          ...payload,
          scopeBranchId: branchId,
          startAt: new Date(slot.startAt),
          endAt: new Date(slot.endAt),
          status:
            'upcoming' as import('src/modules/schedule/schedule.enum').ScheduleStatus,
          createdBy: user.userId,
        });
        await schedules.save(entity);
        created++;
      }
      if (created) {
        const links = manager.getRepository(CRM_ENTITY_MAP.classStaff);
        const link = await links.findOneBy({
          classId: id,
          staffId: dto.teacherId,
        });
        if (!link)
          await links.save(
            links.create({
              classId: id,
              staffId: dto.teacherId,
              role: 'teacher',
              scopeBranchId: branchId,
              createdBy: user.userId,
            }),
          );
        else if (link.role !== 'teacher')
          await links.update(link.id, {
            role: 'teacher',
            updatedBy: user.userId,
          });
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
