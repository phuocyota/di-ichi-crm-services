import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Optional,
} from '@nestjs/common';
import { BranchTransactionService } from 'src/common/branch-scope/branch-transaction.service';
import { InjectRepository } from '@nestjs/typeorm';
import { BaseService } from 'src/common/sql/base.service';
import { EntityManager, In, IsNull, Repository } from 'typeorm';
import { LiveKitSessionEntity } from './livekit-session.entity';
import { LiveKitSessionStatus } from './livekit.enum';

import { legacyRoomName, launchOf } from './online-room-state';
import { ScheduleEntity } from '../schedule/schedule.entity';
import { LiveKitParticipantSessionEntity } from './livekit-participant-session.entity';
import { onlineFlag } from '../live-classroom/online-classroom-flags';

interface MarkRoomActiveOptions {
  scheduleId: string;
  roomName: string;
  roomSid?: string;
  actorUserId?: string;
  metadata?: Record<string, unknown>;
}

@Injectable()
export class LiveKitSessionStoreService extends BaseService {
  constructor(
    @InjectRepository(LiveKitSessionEntity)
    private readonly sessionRepo: Repository<LiveKitSessionEntity>,
    @Optional() private readonly branches?: BranchTransactionService,
  ) {
    super();
  }

  async markRoomActive(options: MarkRoomActiveOptions) {
    if (onlineFlag('ONLINE_SESSION_LIFECYCLE_ENABLED')) {
      return this.withLockedSession(options.scheduleId, async (m, session) => {
        if (session.finalizedAt)
          throw new ForbiddenException('Buổi học đã kết thúc');
        this.applyActiveState(session, options);
        session.startedBy ??= options.actorUserId;
        return m.save(session);
      });
    }
    const existing = await this.sessionRepo.findOneBy({
      scheduleId: options.scheduleId,
    });
    let session =
      existing ??
      this.sessionRepo.create({
        scheduleId: options.scheduleId,
        roomName: options.roomName,
        createdBy: options.actorUserId,
      });

    this.applyActiveState(session, options);
    try {
      return await this.sessionRepo.save(session);
    } catch (error) {
      // Hai request join đồng thời có thể cùng chưa nhìn thấy bản ghi phiên.
      const racedSession = await this.sessionRepo.findOneBy({
        scheduleId: options.scheduleId,
      });
      if (!racedSession) throw error;
      session = racedSession;
      this.applyActiveState(session, options);
      return this.sessionRepo.save(session);
    }
  }

  async markRoomEnded(roomName: string, roomSid: string, endedAt = new Date()) {
    if (!roomSid) return;
    if (onlineFlag('ONLINE_SESSION_LIFECYCLE_ENABLED')) {
      const existing = await this.sessionRepo.findOneBy({
        roomName,
        livekitRoomSid: roomSid,
      });
      if (!existing) return;
      return this.withLockedSession(existing.scheduleId, async (m, session) => {
        if (
          session.finalizedAt ||
          session.status !== LiveKitSessionStatus.ACTIVE ||
          session.livekitRoomSid !== roomSid
        )
          return;
        session.status = LiveKitSessionStatus.ENDED;
        session.endedAt = endedAt;
        session.endedReason = 'room_empty';
        await m.save(session);
      });
    }
    return this.sessionRepo.update(
      {
        roomName,
        livekitRoomSid: roomSid,
        endedAt: IsNull(),
        status: LiveKitSessionStatus.ACTIVE,
      },
      { status: LiveKitSessionStatus.ENDED, endedAt },
    );
  }

  getBySchedule(scheduleId: string) {
    return this.sessionRepo.findOneBy({ scheduleId });
  }

  assertTransportSafe() {
    if (
      this.branches?.hasActiveTransaction ||
      this.sessionRepo.manager.queryRunner?.isTransactionActive
    )
      throw new Error(
        'LiveKit transport phải chạy trong workflow không giữ transaction',
      );
  }

  /** Mỗi phase dùng branch từ ngữ cảnh đã xác thực, không lấy từ input. */
  async phase<T>(work: (m: EntityManager) => Promise<T>): Promise<T> {
    const run = () => this.sessionRepo.manager.transaction(work);
    return this.branches?.branchId
      ? this.branches.run(this.branches.branchId, run)
      : run();
  }

  async withLockedSession<T>(
    scheduleId: string,
    work: (
      m: EntityManager,
      session: LiveKitSessionEntity,
      schedule: ScheduleEntity,
    ) => Promise<T>,
    manager?: EntityManager,
  ): Promise<T> {
    return (await this.runLocked(scheduleId, work, true, manager)) as T;
  }

  async withExistingLockedSession<T>(
    scheduleId: string,
    work: (
      m: EntityManager,
      session: LiveKitSessionEntity,
      schedule: ScheduleEntity,
    ) => Promise<T>,
  ) {
    return this.runLocked(scheduleId, work, false);
  }

  private async runLocked<T>(
    scheduleId: string,
    work: (
      m: EntityManager,
      session: LiveKitSessionEntity,
      schedule: ScheduleEntity,
    ) => Promise<T>,
    create: boolean,
    manager?: EntityManager,
  ) {
    const run = async (m: EntityManager) => {
      // Thứ tự khóa duy nhất Schedule -> session, kể cả worker/webhook.
      const schedule = await m.getRepository(ScheduleEntity).findOne({
        where: { id: scheduleId },
        lock: { mode: 'for_no_key_update' },
      });
      if (!schedule) {
        if (create) throw new BadRequestException('Không tìm thấy buổi học');
        return;
      }
      const repo = m.getRepository(LiveKitSessionEntity);
      let session = await repo.findOne({
        where: { scheduleId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!session && !create) return;
      session ??= await repo.save(
        repo.create({
          scheduleId,
          roomName: legacyRoomName(scheduleId),
          scopeBranchId: schedule.scopeBranchId ?? schedule.branchId,
        }),
      );
      return work(m, session, schedule);
    };
    return manager ? run(manager) : this.phase(run);
  }

  async finalize(
    scheduleId: string,
    actorUserId: string | undefined,
    reason: string,
    committed?: (
      m: EntityManager,
      session: LiveKitSessionEntity,
    ) => Promise<void>,
    manager?: EntityManager,
  ) {
    return this.withLockedSession(
      scheduleId,
      async (m, session) => {
        if (!session.finalizedAt) {
          if (
            session.status === LiveKitSessionStatus.CREATED &&
            (session.metadata?.launch as { state?: string } | undefined)
              ?.state !== 'starting' &&
            reason !== 'schedule_cancelled'
          )
            throw new ConflictException('Buổi học chưa được bắt đầu');
          session.endedAt ??= new Date();
          session.finalizedAt = new Date();
          session.endedBy = actorUserId;
          session.endedReason = reason;
          session.status = LiveKitSessionStatus.ENDED;
          await m.save(session);
          const connections = await m
            .getRepository(LiveKitParticipantSessionEntity)
            .find({
              where: { livekitSessionId: session.id, leftAt: IsNull() },
              lock: { mode: 'pessimistic_write' },
            });
          for (const connection of connections) {
            connection.leftAt = session.endedAt;
            connection.durationSeconds = Math.max(
              0,
              Math.floor(
                (session.endedAt.getTime() - connection.joinedAt.getTime()) /
                  1000,
              ),
            );
            connection.closeSource = 'session_end';
            await m.save(connection);
          }
        }
        await committed?.(m, session);
        return session;
      },
      manager,
    );
  }

  assertMutable(session: LiveKitSessionEntity) {
    if (session.finalizedAt)
      throw new BadRequestException('Buổi học đã kết thúc');
  }

  async findActiveScheduleIds(scheduleIds: string[]) {
    if (!scheduleIds.length) return new Set<string>();
    const sessions = await this.sessionRepo.find({
      select: { scheduleId: true },
      where: {
        scheduleId: In(scheduleIds),
        status: LiveKitSessionStatus.ACTIVE,
      },
    });
    return new Set(sessions.map((session) => session.scheduleId));
  }

  private applyActiveState(
    session: LiveKitSessionEntity,
    options: MarkRoomActiveOptions,
  ) {
    if (session.finalizedAt)
      throw new ForbiddenException('Buổi học đã kết thúc');
    const launch = launchOf(session);
    if (launch && session.roomName !== options.roomName)
      throw new ConflictException(
        'Không được thay phòng của session đang được quản lý',
      );
    session.roomName = options.roomName;
    session.livekitRoomSid = options.roomSid || session.livekitRoomSid;
    session.status = LiveKitSessionStatus.ACTIVE;
    session.startedAt ??= new Date();
    session.endedAt = null;
    session.endedReason = null;
    if (!onlineFlag('ONLINE_SESSION_LIFECYCLE_ENABLED')) {
      // Rollback flag không được xóa generation hoặc mở lại session đã finalize.
    }
    session.metadata = {
      ...(session.metadata ?? {}),
      ...(options.metadata ?? {}),
    };
    session.updatedBy = options.actorUserId;
  }
}
