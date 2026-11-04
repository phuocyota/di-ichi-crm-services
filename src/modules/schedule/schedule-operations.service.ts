import {
  BadRequestException,
  ConflictException,
  Injectable,
} from '@nestjs/common';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { CrmService } from 'src/crm/crm.service';
import type { CrmResourceDefinition } from 'src/crm/crm.types';
import type {
  MutationContext,
  Payload,
  ResourcePolicy,
} from 'src/crm/resource-policy';
import { EntityManager } from 'typeorm';
import { CRM_ENTITY_MAP } from '../entities';
@Injectable()
export class ScheduleOperationsService implements ResourcePolicy {
  readonly readOnlyFields = [
    'teacherConfirmedAt',
    'teacherConfirmedBy',
    'livekitRoomCreatedAt',
  ];
  constructor(private readonly crm: CrmService) {
    crm.registerPolicy('schedule', this);
  }
  beforeSave(ctx: MutationContext) {
    return this.ensureScheduleAvailable(
      ctx.manager,
      ctx.definition,
      ctx.data,
      ctx.id,
      ctx.record,
    );
  }
  async lockScheduleResources(manager: EntityManager, data: Payload) {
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
    const definition = this.crm.getDefinition('schedule');
    const payloads = await Promise.all(
      inputs.map((input) =>
        this.crm.prepareInput(definition, input, false, {}),
      ),
    );
    return this.crm.execute(async (manager) => {
      const result: Payload[] = [];
      for (const data of payloads) {
        await this.crm.ensureForeignKeys(manager, definition, data);
        await this.crm.beforeSave({
          manager,
          definition,
          data,
          user,
          state: {},
        });
        const repo = this.crm.getRepository(manager, 'schedule');
        const row = await repo.save(
          repo.create({ ...data, createdBy: user.userId }),
        );
        result.push(this.crm.toResponse(definition, row));
      }
      return result;
    });
  }

  async ensureScheduleAvailable(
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
}
