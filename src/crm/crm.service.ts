import { isAdministrator } from 'src/common/branch-scope/administrator';
import { createHash } from 'node:crypto';
import type {
  ConvertClassPlanDto,
  QuickClassTeacherDto,
} from 'src/modules/class/dto/create-class.dto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { resolveStudentSale } from 'src/modules/student/student-sale.helper';
import { hash } from 'bcryptjs';
import { isEmail } from 'class-validator';
import { UserStatus } from 'src/modules/user-account/user-account.enum';
import { Brackets, EntityManager, QueryFailedError, Repository } from 'typeorm';
import { DataSource, IsNull } from 'typeorm';
import { UserType } from 'src/common/enum/user-type.enum';
import { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { CRM_RESOURCE_MAP } from './crm.resources';
import { CrmColumnDefinition, CrmResourceDefinition } from './crm.types';
import { CRM_ENTITY_MAP } from 'src/modules/entities';
import {
  buildClassSchedulePlan,
  ClassSchedulePlan,
} from 'src/modules/class/class-schedule-plan';

type Payload = Record<string, unknown>;
const STUDENT_INITIAL_PASSWORD = '123456';
const TEACHER_INITIAL_PASSWORD = '123456';

@Injectable()
export class CrmService {
  constructor(private readonly dataSource: DataSource) {}
  async createClassTeacher(
    classId: string,
    dto: QuickClassTeacherDto,
    user: JwtPayload,
  ) {
    if (!isAdministrator(user.userType))
      throw new ForbiddenException('Chỉ quản trị được tạo giáo viên tại lớp');
    const email = this.accountEmail(dto.email);
    const passwordHash = await hash(TEACHER_INITIAL_PASSWORD, 12);
    return this.execute(async (manager) => {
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
        await this.assertAccountEmailAvailable(manager, email);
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
        await this.assertAccountEmailAvailable(manager, email);
        await this.createLinkedTeacherAccount(
          manager,
          teacher.id,
          email,
          passwordHash,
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
        teacher: this.toResponse(
          this.getDefinition('staff'),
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
    return this.classPlanPreview(this.dataSource.manager, id);
  }
  async convertClassPlan(
    id: string,
    dto: ConvertClassPlanDto,
    user: JwtPayload,
  ) {
    if (!isAdministrator(user.userType))
      throw new ForbiddenException('Chỉ quản trị được chuyển lịch dự kiến');
    return this.execute(async (manager) => {
      await this.lockScheduleResources(manager, {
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
      const definition = this.getDefinition('schedule');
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
        await this.ensureScheduleAvailable(manager, definition, payload);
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

  private async lockScheduleResources(manager: EntityManager, data: Payload) {
    // Same lock order for conversion and every normal schedule write.
    if (typeof data.teacherId === 'string')
      await manager.getRepository(CRM_ENTITY_MAP.staff).findOne({
        where: { id: data.teacherId },
        lock: { mode: 'pessimistic_write' },
      });
    if (typeof data.roomId === 'string')
      await manager.getRepository(CRM_ENTITY_MAP.room).findOne({
        where: { id: data.roomId },
        lock: { mode: 'pessimistic_write' },
      });
    if (typeof data.classId === 'string')
      await manager.getRepository(CRM_ENTITY_MAP.class).findOne({
        where: { id: data.classId },
        lock: { mode: 'pessimistic_write' },
      });
  }

  async createSchedules(inputs: Payload[], user: JwtPayload) {
    const definition = this.getDefinition('schedule');
    const payloads = await Promise.all(
      inputs.map((input) => this.preparePayload(definition, input, false)),
    );
    return this.execute(async (manager) => {
      const result: Payload[] = [];
      for (const data of payloads) {
        await this.ensureForeignKeys(manager, definition, data);
        this.validateBusinessRules(definition, data);
        await this.ensureScheduleAvailable(manager, definition, data);
        const repo = this.getRepository(manager, 'schedule');
        const row = await repo.save(
          repo.create({ ...data, createdBy: user.userId }),
        );
        result.push(this.toResponse(definition, row));
      }
      return result;
    });
  }

  async create(resourceName: string, body: Payload, user: JwtPayload) {
    const definition = this.getDefinition(resourceName);
    const weekly =
      definition.name === 'class' ? body.weeklySchedule : undefined;
    const repeatUntilEnd =
      definition.name === 'class' && body.repeatUntilEnd === true;
    if (
      definition.name === 'class' &&
      body.repeatUntilEnd != null &&
      typeof body.repeatUntilEnd !== 'boolean'
    )
      throw new BadRequestException('Tùy chọn lặp lịch không hợp lệ');
    if (repeatUntilEnd && (!Array.isArray(weekly) || !weekly.length))
      throw new BadRequestException('Nhập lịch tuần để lặp toàn khóa');
    if (weekly != null && (!Array.isArray(weekly) || weekly.length > 21))
      throw new BadRequestException('Lịch tuần không hợp lệ');
    if (definition.name === 'class') {
      body = { ...body };
      delete body.weeklySchedule;
      delete body.repeatUntilEnd;
      delete body.plannedSchedule;
    }
    const isTeacher =
      definition.name === 'staff' &&
      String(body.type).trim().toUpperCase() === 'TEACHER';
    if (isTeacher || ['student', 'userAccount'].includes(definition.name))
      body = { ...body, email: this.accountEmail(body.email) };
    const data = await this.preparePayload(definition, body, false);
    const studentPasswordHash =
      definition.name === 'student'
        ? await hash(STUDENT_INITIAL_PASSWORD, 12)
        : null;

    const teacherPasswordHash = isTeacher
      ? await hash(TEACHER_INITIAL_PASSWORD, 12)
      : null;
    return this.execute(async (manager) => {
      if (definition.name === 'student') {
        data.assignedSaleUserId = await resolveStudentSale(
          manager,
          user,
          String(data.branchId),
          data.assignedSaleUserId as string | null | undefined,
          true,
        );
      }
      await this.ensureForeignKeys(manager, definition, data);
      this.validateBusinessRules(definition, data);
      await this.ensureScheduleAvailable(manager, definition, data);
      if (isTeacher || ['student', 'userAccount'].includes(definition.name))
        await this.assertAccountEmailAvailable(manager, String(data.email));
      const repo = this.getRepository(manager, definition.name);
      const record = repo.create({ ...data, createdBy: user.userId });
      const saved = await repo.save(record);
      if (definition.name === 'class' && Array.isArray(weekly)) {
        const scheduleDef = this.getDefinition('classWeeklySchedule');
        const slots: Payload[] = [];
        for (const input of weekly) {
          if (!input || typeof input !== 'object' || Array.isArray(input))
            throw new BadRequestException('Buổi học không hợp lệ');
          const slot = await this.preparePayload(
            scheduleDef,
            { ...(input as Payload), classId: saved.id },
            false,
          );
          if (
            !Number.isInteger(slot.weekday) ||
            Number(slot.weekday) < 0 ||
            Number(slot.weekday) > 6
          )
            throw new BadRequestException('Thứ trong tuần không hợp lệ');
          await this.ensureForeignKeys(manager, scheduleDef, slot);
          this.validateBusinessRules(scheduleDef, slot);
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
          const schedules = this.getRepository(manager, scheduleDef.name);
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
      if (definition.name === 'student') {
        await this.createLinkedStudentAccount(
          manager,
          String(saved.id),
          String(data.email),
          studentPasswordHash!,
          user.userId,
          user.branchId,
        );
      }
      if (isTeacher) {
        await this.createLinkedTeacherAccount(
          manager,
          String(saved.id),
          String(data.email),
          teacherPasswordHash!,
          user,
          String(data.branchId),
        );
      }
      await this.recalculateFromResource(manager, definition.name, saved);
      return this.toResponse(definition, saved);
    });
  }

  async createStudentAccount(
    studentId: string,
    emailInput: string,
    user: JwtPayload,
  ) {
    if (!isAdministrator(user.userType))
      throw new ForbiddenException('Chỉ admin được tạo tài khoản học viên');
    const email = this.accountEmail(emailInput);
    const passwordHash = await hash(STUDENT_INITIAL_PASSWORD, 12);
    return this.execute(async (manager) => {
      const students = manager.getRepository(CRM_ENTITY_MAP.student);
      const student = await students.findOne({
        where: { id: studentId, deletedAt: IsNull() },
        lock: { mode: 'pessimistic_write' },
      });
      if (!student) throw new NotFoundException('Học viên không tồn tại');
      if (
        await manager
          .getRepository(CRM_ENTITY_MAP.userAccount)
          .existsBy({ studentId })
      )
        throw new ConflictException('Học viên đã có tài khoản đăng nhập');
      await this.assertAccountEmailAvailable(manager, email);
      const account = await this.createLinkedStudentAccount(
        manager,
        studentId,
        email,
        passwordHash,
        user.userId,
        user.branchId,
      );
      await students.update(studentId, { email, updatedBy: user.userId });
      return {
        studentId,
        accountId: account.id,
        email,
        userType: UserType.STUDENT,
      };
    });
  }

  private async createLinkedTeacherAccount(
    manager: EntityManager,
    staffId: string,
    email: string,
    passwordHash: string,
    user: JwtPayload,
    branchId: string,
  ) {
    const roles = manager.getRepository(CRM_ENTITY_MAP.role);
    let role = await roles.findOneBy({ code: 'teacher' });
    if (!role) {
      if (user.branchId)
        throw new ServiceUnavailableException(
          'Chưa cấu hình vai trò Giáo viên. Vui lòng liên hệ quản trị hệ thống.',
        );
      await roles.upsert({ code: 'teacher', name: 'Giáo viên' }, ['code']);
      role = await roles.findOneByOrFail({ code: 'teacher' });
    }
    const accounts = manager.getRepository(CRM_ENTITY_MAP.userAccount);
    const account = await accounts.save(
      accounts.create({
        staffId,
        email,
        passwordHash,
        status: UserStatus.ACTIVE,
        scopeBranchId: branchId,
        createdBy: user.userId,
      }),
    );
    await manager.getRepository(CRM_ENTITY_MAP.userRole).save({
      userId: account.id,
      roleId: role.id,
      scopeBranchId: branchId,
      createdBy: user.userId,
    });
    return account;
  }

  private async createLinkedStudentAccount(
    manager: EntityManager,
    studentId: string,
    email: string,
    passwordHash: string,
    actorId: string,
    branchId?: string,
  ) {
    const accounts = manager.getRepository(CRM_ENTITY_MAP.userAccount);
    const account = await accounts.save(
      accounts.create({
        studentId,
        email,
        passwordHash,
        status: UserStatus.ACTIVE,
        createdBy: actorId,
      }),
    );
    const roles = manager.getRepository(CRM_ENTITY_MAP.role);
    let role = await roles.findOneBy({ code: 'student' });
    // Canonical roles are shared, read-only configuration for branch accounts.
    // An upsert would attempt to update that shared row even when it exists.
    if (!role) {
      if (branchId)
        throw new ServiceUnavailableException(
          'Chưa cấu hình vai trò Học sinh. Vui lòng liên hệ quản trị hệ thống.',
        );
      await roles.upsert({ code: 'student', name: 'Học sinh' }, ['code']);
      role = await roles.findOneByOrFail({ code: 'student' });
    }
    await manager
      .getRepository(CRM_ENTITY_MAP.userRole)
      .save({ userId: account.id, roleId: role.id, createdBy: actorId });
    return account;
  }

  async findAll(resourceName: string, query: Payload) {
    const definition = this.getDefinition(resourceName);
    const page = Number(query.page ?? 1);
    const size = Number(query.size ?? 10);
    if (
      !Number.isInteger(page) ||
      page < 1 ||
      !Number.isInteger(size) ||
      size < 1 ||
      size > 100
    ) {
      throw new BadRequestException('page và size không hợp lệ');
    }
    const repo = this.getRepository(this.dataSource, definition.name);
    const qb = repo.createQueryBuilder('item');
    const allowedQuery = new Set([
      'page',
      'size',
      'search',
      ...definition.columns
        .filter((column) => !column.hidden)
        .map((column) => column.property),
    ]);
    const invalidQuery = Object.keys(query).find(
      (key) => !allowedQuery.has(key),
    );
    if (invalidQuery) {
      throw new BadRequestException(`Query ${invalidQuery} không hợp lệ`);
    }

    for (const column of definition.columns) {
      if (column.hidden) continue;
      const value = query[column.property];
      if (value !== undefined && value !== '') {
        qb.andWhere(`item.${column.property} = :${column.property}`, {
          [column.property]: value,
        });
      }
    }

    if (query.search !== undefined && typeof query.search !== 'string') {
      throw new BadRequestException('search phải là chuỗi');
    }
    const search = (query.search ?? '').trim();
    const searchable = definition.columns.filter((column) => column.search);
    if (search && searchable.length) {
      qb.andWhere(
        new Brackets((nested) => {
          searchable.forEach((column, index) => {
            const sql = `item.${column.property} ILIKE :search`;
            if (index === 0) nested.where(sql);
            else nested.orWhere(sql);
          });
        }),
        { search: `%${search}%` },
      );
    }

    qb.orderBy('item.createdAt', 'DESC')
      .skip((page - 1) * size)
      .take(size);
    const [records, total] = await qb.getManyAndCount();
    return {
      page,
      size,
      total,
      data: records.map((record) => this.toResponse(definition, record)),
    };
  }

  async findOne(resourceName: string, id: string) {
    const definition = this.getDefinition(resourceName);
    const record = await this.getRepository(
      this.dataSource,
      definition.name,
    ).findOne({ where: { id } });
    if (!record) {
      throw new NotFoundException(`${definition.label} không tồn tại`);
    }
    return this.toResponse(definition, record);
  }

  async update(
    resourceName: string,
    id: string,
    body: Payload,
    user: JwtPayload,
  ) {
    const definition = this.getDefinition(resourceName);
    if (definition.name === 'class' && body.plannedSchedule !== undefined)
      throw new BadRequestException(
        'Lịch dự kiến được quản lý theo lịch tuần và ngày của lớp',
      );
    if (
      ['student', 'userAccount'].includes(definition.name) &&
      body.email !== undefined
    )
      body = { ...body, email: this.accountEmail(body.email) };
    const data = await this.preparePayload(definition, body, true);

    return this.execute(async (manager) => {
      const repo = this.getRepository(manager, definition.name);
      const record = await repo.findOne({
        where: { id },
        ...(['userAccount', 'class'].includes(definition.name)
          ? { lock: { mode: 'pessimistic_write' as const } }
          : {}),
      });
      if (!record) {
        throw new NotFoundException(`${definition.label} không tồn tại`);
      }
      const previous = { ...record };
      if (definition.name === 'userAccount') {
        if (data.email !== undefined) {
          const email = this.accountEmail(data.email);
          await this.assertAccountEmailAvailable(manager, email, id);
          if (typeof record.studentId === 'string')
            await manager
              .getRepository(CRM_ENTITY_MAP.student)
              .update(record.studentId, {
                email,
                updatedBy: user.userId,
              });
        }
        if (data.passwordHash !== undefined)
          record.tokenVersion = Number(record.tokenVersion ?? 0) + 1;
      }
      if (definition.name === 'student') {
        if (record.deletedAt)
          throw new NotFoundException('Học viên không tồn tại');
        if (data.email !== undefined) {
          const email = this.accountEmail(data.email);
          const account = await manager
            .getRepository(CRM_ENTITY_MAP.userAccount)
            .findOneBy({ studentId: id });
          await this.assertAccountEmailAvailable(manager, email, account?.id);
          if (account)
            await manager
              .getRepository(CRM_ENTITY_MAP.userAccount)
              .update(account.id, {
                email,
                updatedBy: user.userId,
              });
        }
        const branchId = String(data.branchId ?? record.branchId);
        if (data.assignedSaleUserId !== undefined) {
          data.assignedSaleUserId = await resolveStudentSale(
            manager,
            user,
            branchId,
            data.assignedSaleUserId as string | null,
            false,
          );
        } else if (
          data.branchId !== undefined &&
          data.branchId !== record.branchId &&
          record.assignedSaleUserId
        ) {
          await resolveStudentSale(
            manager,
            user,
            branchId,
            record.assignedSaleUserId as string,
            false,
          );
        }
      }
      await this.ensureForeignKeys(manager, definition, data);
      this.validateBusinessRules(definition, data, record);
      if (
        definition.name === 'class' &&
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
      await this.ensureScheduleAvailable(manager, definition, data, id, record);
      Object.assign(record, data, { updatedBy: user.userId });
      const saved = await repo.save(record);
      await this.recalculateFromResource(
        manager,
        definition.name,
        saved,
        previous,
      );
      return this.toResponse(definition, saved);
    });
  }

  async remove(resourceName: string, id: string) {
    const definition = this.getDefinition(resourceName);
    return this.execute(async (manager) => {
      const repo = this.getRepository(manager, definition.name);
      const record = await repo.findOne({ where: { id } });
      if (!record) {
        throw new NotFoundException(`${definition.label} không tồn tại`);
      }
      await this.deletePolymorphicReferences(manager, definition, id);
      await repo.remove(record);
      await this.recalculateFromResource(manager, definition.name, record);
      return this.toResponse(definition, record);
    });
  }

  private getDefinition(name: string): CrmResourceDefinition {
    const definition = CRM_RESOURCE_MAP.get(name);
    if (!definition) {
      throw new NotFoundException('Tài nguyên không tồn tại');
    }
    return definition;
  }

  private accountEmail(value: unknown): string {
    if (typeof value !== 'string' || !isEmail(value.trim()))
      throw new BadRequestException('Email là bắt buộc và phải đúng định dạng');
    return value.trim().toLowerCase();
  }

  private async assertAccountEmailAvailable(
    manager: EntityManager,
    email: string,
    exceptId?: string,
  ) {
    const query = manager
      .getRepository(CRM_ENTITY_MAP.userAccount)
      .createQueryBuilder('account')
      .where('LOWER(account.email) = :email', { email });
    if (exceptId) query.andWhere('account.id <> :exceptId', { exceptId });
    if (await query.getExists())
      throw new ConflictException('Email đã được sử dụng cho tài khoản khác');
  }

  private async preparePayload(
    definition: CrmResourceDefinition,
    input: Payload,
    partial: boolean,
  ): Promise<Payload> {
    const body = Object.fromEntries(
      Object.entries(input).filter(([, value]) => value !== undefined),
    );
    if (definition.name === 'userAccount' && body.password !== undefined) {
      if (typeof body.password !== 'string' || body.password.length < 8) {
        throw new BadRequestException('password phải có ít nhất 8 ký tự');
      }
      body.passwordHash = await hash(body.password, 12);
      delete body.password;
    }
    if (definition.name === 'authSession' && body.refreshToken !== undefined) {
      if (typeof body.refreshToken !== 'string' || !body.refreshToken) {
        throw new BadRequestException('refreshToken không hợp lệ');
      }
      body.refreshTokenHash = await hash(body.refreshToken, 12);
      delete body.refreshToken;
    }
    if ('passwordHash' in input || 'refreshTokenHash' in input) {
      throw new BadRequestException('Không được gửi trực tiếp giá trị hash');
    }

    const writable = new Map(
      definition.columns.map((column) => [column.property, column]),
    );
    const calculated = new Set([
      'createdBy',
      'updatedBy',
      'createdAt',
      'updatedAt',
    ]);
    if (definition.name === 'enrollment') calculated.add('expiresAt');
    if (definition.name === 'schedule') {
      calculated.add('teacherConfirmedAt');
      calculated.add('teacherConfirmedBy');
      calculated.add('livekitRoomCreatedAt');
    }
    if (definition.name === 'financeTransaction') {
      [
        'promotionAmount',
        'voucherAmount',
        'discountAmount',
        'scholarshipAmount',
        'payableAmount',
        'paidAmount',
        'refundedAmount',
        'debtAmount',
      ].forEach((field) => calculated.add(field));
    }
    const result: Payload = {};
    for (const [key, value] of Object.entries(body)) {
      const column = writable.get(key);
      if (!column || calculated.has(key)) {
        throw new BadRequestException(`Field ${key} không hợp lệ hoặc chỉ đọc`);
      }
      const normalizedValue = value === '' && column.nullable ? null : value;
      this.validateValue(column, normalizedValue);
      result[key] = normalizedValue;
    }

    if (!partial) {
      for (const column of definition.columns) {
        if (
          !column.nullable &&
          column.default === undefined &&
          !calculated.has(column.property) &&
          result[column.property] === undefined
        ) {
          throw new BadRequestException(`${column.property} là bắt buộc`);
        }
      }
    }
    return result;
  }

  private validateValue(column: CrmColumnDefinition, value: unknown) {
    if (value === null && column.nullable) return;
    if (value === null || value === undefined) {
      throw new BadRequestException(`${column.property} không được để trống`);
    }
    if (
      column.type === 'uuid' &&
      (typeof value !== 'string' ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
          value,
        ))
    ) {
      throw new BadRequestException(`${column.property} phải là UUID hợp lệ`);
    }
    if (['integer', 'bigint', 'decimal'].includes(column.type)) {
      const number = Number(value);
      if (!Number.isFinite(number) || number < 0) {
        throw new BadRequestException(`${column.property} phải là số không âm`);
      }
      if (column.type === 'integer' && !Number.isInteger(number)) {
        throw new BadRequestException(`${column.property} phải là số nguyên`);
      }
    }
    if (column.type === 'boolean' && typeof value !== 'boolean') {
      throw new BadRequestException(`${column.property} phải là boolean`);
    }
    if (
      ['varchar', 'text', 'time'].includes(column.type) &&
      typeof value !== 'string'
    ) {
      throw new BadRequestException(`${column.property} phải là chuỗi`);
    }
    if (
      column.type === 'time' &&
      (typeof value !== 'string' ||
        !/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/.test(value))
    ) {
      throw new BadRequestException(`${column.property} phải là giờ hợp lệ`);
    }
    if (
      ['date', 'timestamptz'].includes(column.type) &&
      (typeof value !== 'string' || Number.isNaN(Date.parse(value)))
    ) {
      throw new BadRequestException(`${column.property} phải là ngày hợp lệ`);
    }
    if (
      column.values &&
      (typeof value !== 'string' || !column.values.includes(value))
    ) {
      throw new BadRequestException(
        `${column.property} phải thuộc một trong các giá trị: ${column.values.join(', ')}`,
      );
    }
  }

  private async ensureScheduleAvailable(
    manager: EntityManager,
    definition: CrmResourceDefinition,
    data: Payload,
    ignoredId?: string,
    existing: Payload = {},
  ) {
    if (definition.name !== 'schedule') return;
    await this.lockScheduleResources(manager, { ...existing, ...data });
    const teacherId = data.teacherId ?? existing.teacherId;
    const roomId = data.roomId ?? existing.roomId;
    const startAt = data.startAt ?? existing.startAt;
    const endAt = data.endAt ?? existing.endAt;
    if (new Date(String(startAt)) >= new Date(String(endAt))) {
      throw new BadRequestException('startAt phải nhỏ hơn endAt');
    }
    const qb = manager
      .getRepository(CRM_ENTITY_MAP.schedule)
      .createQueryBuilder('schedule')
      .where('schedule.startAt < :endAt AND schedule.endAt > :startAt', {
        startAt,
        endAt,
      })
      .andWhere(
        '(schedule.teacherId = :teacherId OR schedule.roomId = :roomId OR schedule.classId = :classId)',
        {
          teacherId,
          classId: data.classId ?? existing.classId,
          roomId: roomId ?? null,
        },
      )
      .andWhere('schedule.status != :cancelled', { cancelled: 'cancelled' });
    if (ignoredId) qb.andWhere('schedule.id != :ignoredId', { ignoredId });
    if (await qb.getExists()) {
      throw new ConflictException(
        'Lớp học, giáo viên hoặc phòng học bị trùng lịch',
      );
    }
  }

  private async ensureForeignKeys(
    manager: EntityManager,
    definition: CrmResourceDefinition,
    data: Payload,
  ) {
    for (const column of definition.columns.filter((item) => item.target)) {
      const id = data[column.property];
      if (id === undefined || id === null) continue;
      if (typeof id !== 'string') {
        throw new ConflictException(`${column.property} không hợp lệ`);
      }
      const exists = await this.getRepository(manager, column.target!).exists({
        where: { id },
      });
      if (!exists) {
        throw new ConflictException(
          `${column.property} không tham chiếu đến dữ liệu tồn tại`,
        );
      }
    }
  }

  private validateBusinessRules(
    definition: CrmResourceDefinition,
    data: Payload,
    existing: Payload = {},
  ) {
    const value = (property: string) => data[property] ?? existing[property];
    const datePairs: Array<[string, string]> = [
      ['startDate', 'endDate'],
      ['validFrom', 'validTo'],
      ['startTime', 'endTime'],
    ];
    for (const [start, end] of datePairs) {
      if (
        value(start) &&
        value(end) &&
        String(value(start)) >= String(value(end))
      ) {
        throw new BadRequestException(`${start} phải nhỏ hơn ${end}`);
      }
    }
    if (
      value('scheduledAt') &&
      value('endAt') &&
      new Date(String(value('scheduledAt'))) >= new Date(String(value('endAt')))
    ) {
      throw new BadRequestException('scheduledAt phải nhỏ hơn endAt');
    }
    if (
      value('score') !== undefined &&
      value('maxScore') !== undefined &&
      Number(value('score')) > Number(value('maxScore'))
    ) {
      throw new BadRequestException('score không được lớn hơn maxScore');
    }
    if (
      value('discountType') === 'percentage' &&
      Number(value('discountValue')) > 100
    ) {
      throw new BadRequestException(
        'discountValue phần trăm không được quá 100',
      );
    }
    if (
      definition.name === 'receipt' &&
      value('status') === 'cancelled' &&
      !value('cancelReason')
    ) {
      throw new BadRequestException(
        'cancelReason là bắt buộc khi hủy phiếu thu',
      );
    }
  }

  private async recalculateFromResource(
    manager: EntityManager,
    resource: string,
    record: Payload,
    previous?: Payload,
  ) {
    const children = new Set([
      'payment',
      'refund',
      'transactionPromotion',
      'transactionVoucher',
      'transactionScholarship',
      'manualDiscount',
    ]);
    if (resource === 'financeTransaction') {
      await this.recalculateFinance(manager, String(record.id));
    } else if (children.has(resource)) {
      const ids = new Set(
        [record.transactionId, previous?.transactionId]
          .filter(Boolean)
          .map(String),
      );
      for (const id of ids) await this.recalculateFinance(manager, id);
    }
  }

  private async recalculateFinance(manager: EntityManager, id: string) {
    const repo = manager.getRepository(CRM_ENTITY_MAP.financeTransaction);
    const transaction = await repo.findOne({ where: { id } });
    if (!transaction) return;
    const sum = async (resource: string, field: string, where = '') => {
      const row = await manager
        .getRepository(CRM_ENTITY_MAP[resource as keyof typeof CRM_ENTITY_MAP])
        .createQueryBuilder('item')
        .select(`COALESCE(SUM(item.${field}), 0)`, 'total')
        .where('item.transactionId = :id', { id })
        .andWhere(where || '1 = 1')
        .getRawOne<{ total: string }>();
      return Number(row?.total ?? 0);
    };
    const promotionAmount = await sum('transactionPromotion', 'appliedAmount');
    const voucherAmount = await sum('transactionVoucher', 'appliedAmount');
    const scholarshipAmount = await sum(
      'transactionScholarship',
      'appliedAmount',
    );
    const discountAmount = await sum('manualDiscount', 'amount');
    const paidAmount = await sum(
      'payment',
      'amount',
      "item.status = 'successful'",
    );
    const refundedAmount = await sum(
      'refund',
      'amount',
      "item.status IN ('successful', 'completed')",
    );
    const payableAmount = Math.max(
      Number(transaction.tuitionFee) -
        promotionAmount -
        voucherAmount -
        scholarshipAmount -
        discountAmount,
      0,
    );
    const debtAmount = Math.max(payableAmount - paidAmount + refundedAmount, 0);
    let status = String(transaction.status);
    if (status !== 'cancelled') {
      status = debtAmount === 0 ? 'paid' : paidAmount > 0 ? 'partial' : 'debt';
      if (
        status === 'debt' &&
        new Date(String(transaction.dueDate)) < new Date()
      ) {
        status = 'overdue';
      }
    }
    Object.assign(transaction, {
      promotionAmount,
      voucherAmount,
      scholarshipAmount,
      discountAmount,
      payableAmount,
      paidAmount,
      refundedAmount,
      debtAmount,
      status,
    });
    await repo.save(transaction);
  }

  private async deletePolymorphicReferences(
    manager: EntityManager,
    definition: CrmResourceDefinition,
    id: string,
  ) {
    await manager
      .getRepository(CRM_ENTITY_MAP.auditLog)
      .delete({ entityType: definition.name, entityId: id });
    await manager
      .getRepository(CRM_ENTITY_MAP.messageRecipient)
      .delete({ recipientType: definition.name, recipientId: id });
  }

  private toResponse(definition: CrmResourceDefinition, record: Payload) {
    const response = { ...record };
    for (const column of definition.columns) {
      if (column.hidden) delete response[column.property];
    }
    return response;
  }

  private getRepository(source: DataSource | EntityManager, resource: string) {
    const target = CRM_ENTITY_MAP[resource as keyof typeof CRM_ENTITY_MAP];
    if (!target) throw new NotFoundException('Entity không tồn tại');
    return source.getRepository(target) as unknown as Repository<Payload>;
  }

  private async execute<T>(callback: (manager: EntityManager) => Promise<T>) {
    try {
      return await this.dataSource.transaction(callback);
    } catch (error) {
      if (error instanceof QueryFailedError) {
        const code = (error.driverError as { code?: string }).code;
        if (code === '23505') throw new ConflictException('Dữ liệu đã tồn tại');
        if (code === '23503') {
          throw new ConflictException('Dữ liệu liên quan không hợp lệ');
        }
      }
      throw error;
    }
  }
}
