import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { BaseService } from 'src/common/sql/base.service';
import { In, IsNull, Repository } from 'typeorm';
import { LiveKitSessionEntity } from './livekit-session.entity';
import { LiveKitSessionStatus } from './livekit.enum';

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
  ) {
    super();
  }

  async markRoomActive(options: MarkRoomActiveOptions) {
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
    session.roomName = options.roomName;
    session.livekitRoomSid = options.roomSid || session.livekitRoomSid;
    session.status = LiveKitSessionStatus.ACTIVE;
    session.startedAt ??= new Date();
    session.endedAt = null;
    session.metadata = {
      ...(session.metadata ?? {}),
      ...(options.metadata ?? {}),
    };
    session.updatedBy = options.actorUserId;
  }
}
