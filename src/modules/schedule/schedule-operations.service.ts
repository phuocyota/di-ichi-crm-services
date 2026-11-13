import { LiveKitSessionEntity } from '../livekit/livekit-session.entity';
import { intentsOf, launchOf } from '../livekit/online-room-state';
import { LiveClassroomService } from '../live-classroom/live-classroom.service';
import { onlineFlag } from '../live-classroom/online-classroom-flags';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  Optional,
} from '@nestjs/common';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { BaseService } from 'src/common/sql/base.service';
import { CrmService } from 'src/crm/crm.service';
import type {
  MutationContext,
  MutationResult,
  Payload,
  ResourcePolicy,
} from 'src/crm/resource-policy';
import { EntityManager } from 'typeorm';
import { CRM_ENTITY_MAP } from '../entities';
@Injectable()
export class ScheduleOperationsService
  extends BaseService
  implements ResourcePolicy
{
  get lockOnUpdate() {
    return onlineFlag('ONLINE_SESSION_LIFECYCLE_ENABLED');
  }
  readonly readOnlyFields = [
    'teacherConfirmedAt',
    'teacherConfirmedBy',
    'livekitRoomCreatedAt',
  ];
  constructor(
    private readonly crm: CrmService,
    @Optional() private readonly classroom?: LiveClassroomService,
  ) {
    super();

    crm.registerPolicy('schedule', this);
    crm.registerCleanup(this);
  }
  async beforeRemove(manager: EntityManager, resource: string, id: string) {
    if (resource !== 'schedule') return;
    await manager
      .getRepository(CRM_ENTITY_MAP.schedule)
      .findOne({ where: { id }, lock: { mode: 'for_no_key_update' } });
    const session = await manager.getRepository(LiveKitSessionEntity).findOne({
      where: { scheduleId: id },
      lock: { mode: 'pessimistic_write' },
    });
    if (
      session &&
      ((!!launchOf(session) && !session.finalizedAt) ||
        intentsOf(session).length ||
        session.metadata?.reconcilePending ||
        session.metadata?.cleanupPending ||
        session.metadata?.launchQuarantine ||
        (Array.isArray(session.metadata?.quarantinedRooms) &&
          session.metadata.quarantinedRooms.length > 0))
    )
      throw new ConflictException(
        'Cần kết thúc và dọn phòng trước khi xóa buổi học',
      );
  }
  async afterMutation(ctx: MutationResult) {
    if (
      ctx.previous &&
      ctx.record.status === 'cancelled' &&
      ctx.previous?.status !== 'cancelled'
    ) {
      if (!onlineFlag('ONLINE_SESSION_LIFECYCLE_ENABLED')) {
        const session = await ctx.manager
          .getRepository(LiveKitSessionEntity)
          .findOneBy({ scheduleId: String(ctx.record.id) });
        // Rollback flag vẫn phải drain session đã được lifecycle quản lý.
        if (!session || !launchOf(session)) return;
      }
      if (!this.classroom)
        throw new Error('LiveClassroomService chưa được cấu hình');
      await this.classroom.cancelOnlineSession(
        String(ctx.record.id),
        ctx.user?.userId,
        'schedule_cancelled',
        ctx.manager,
      );
    }
  }
  beforeSave(ctx: MutationContext) {
    return this.ensureScheduleAvailable(
      ctx.manager,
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
    data: Payload,
    ignoredId?: string,
    existing: Payload = {},
  ) {
    await this.lockScheduleResources(manager, { ...existing, ...data });
    return this.assertScheduleAvailable(manager, data, ignoredId, existing);
  }

  /** Caller must hold the teacher/room/class locks in lockScheduleResources order. */
  async assertScheduleAvailable(
    manager: EntityManager,
    data: Payload,
    ignoredId?: string,
    existing: Payload = {},
  ) {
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
