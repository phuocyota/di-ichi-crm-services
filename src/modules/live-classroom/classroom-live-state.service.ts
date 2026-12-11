import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { randomInt } from 'node:crypto';
import { BaseService } from 'src/common/sql/base.service';
import { EntityManager, In, IsNull, Repository } from 'typeorm';
import { LIVE_RECORDING_STATUSES } from '../livekit/livekit-recording-state';
import { LiveKitRecordingEntity } from '../livekit/livekit-recording.entity';
import { LiveKitSessionEntity } from '../livekit/livekit-session.entity';
import type { ScheduleEntity } from '../schedule/schedule.entity';
import { ClassroomLiveStateEntity } from './classroom-live-state.entity';
import {
  DEFAULT_SETTINGS,
  normalizeActivity,
  type LiveActivity,
  type LiveBreakout,
  type LiveSettings,
  type LiveState,
  type RandomInt,
} from './classroom-live-state.logic';

/** Bản nháp trạng thái mà một lệnh được phép sửa. */
export interface LiveStateDraft {
  settings: LiveSettings;
  activity: LiveActivity | null;
  breakout: LiveBreakout | null;
}

/** Payload pg_notify tối đa ~8000 byte; vượt ngưỡng này chỉ gửi version để client tự tải lại. */
export const LIVE_STATE_NOTIFY_LIMIT = 7000;

/** Khóa phiên: trạng thái của phiên LiveKit trước không được mang sang phiên mới. */
export function liveSessionKey(session: LiveKitSessionEntity | null) {
  if (!session) return 'legacy';
  return `${session.id}:${session.roomName}`;
}

/** Chia nhóm chỉ tính là đang mở khi thuộc đúng phiên hiện hành. */
export async function isBreakoutOpen(
  m: EntityManager,
  scheduleId: string,
  session: LiveKitSessionEntity | null,
) {
  const row = await m
    .getRepository(ClassroomLiveStateEntity)
    .findOneBy({ scheduleId });
  return Boolean(row?.breakout && row.sessionKey === liveSessionKey(session));
}

@Injectable()
export class ClassroomLiveStateService extends BaseService {
  /** Nguồn ngẫu nhiên mật mã; spec có thể thay thế. */
  random: RandomInt = (max) => randomInt(max);

  constructor(
    @InjectRepository(ClassroomLiveStateEntity)
    private readonly stateRepo: Repository<ClassroomLiveStateEntity>,
  ) {
    super();
  }

  /** Đọc trạng thái hiện hành (không khóa). Gọi trong BranchTransactionService.run. */
  async get(scheduleId: string): Promise<LiveState> {
    const m = this.stateRepo.manager;
    const [row, session] = await Promise.all([
      m.getRepository(ClassroomLiveStateEntity).findOneBy({ scheduleId }),
      m.getRepository(LiveKitSessionEntity).findOneBy({ scheduleId }),
    ]);
    return this.view(scheduleId, row, liveSessionKey(session));
  }

  /**
   * Khóa dòng trạng thái của buổi học, áp dụng `work` lên bản nháp rồi lưu với version mới.
   * Chỉ có thao tác DB trong phase này (không gọi LiveKit khi đang giữ khóa).
   */
  async mutate(
    schedule: Pick<ScheduleEntity, 'id' | 'scopeBranchId' | 'branchId'>,
    actorUserId: string,
    work: (draft: LiveStateDraft, m: EntityManager) => Promise<void> | void,
  ): Promise<LiveState> {
    const m = this.stateRepo.manager;
    const repo = m.getRepository(ClassroomLiveStateEntity);
    const session = await m
      .getRepository(LiveKitSessionEntity)
      .findOneBy({ scheduleId: schedule.id });
    const key = liveSessionKey(session);
    let row = await repo.findOne({
      where: { scheduleId: schedule.id },
      lock: { mode: 'pessimistic_write' },
    });
    if (!row)
      // Hai lệnh đồng thời có thể cùng tạo dòng: unique(schedule_id) chặn, gateway thử lại một lần.
      row = await repo.save(
        repo.create({
          scheduleId: schedule.id,
          scopeBranchId: schedule.scopeBranchId ?? schedule.branchId,
          sessionKey: key,
          settings: {},
          activity: null,
          breakout: null,
          version: 0,
          createdBy: actorUserId,
        }),
      );
    const fresh = row.sessionKey !== key;
    const draft: LiveStateDraft = {
      settings: { ...DEFAULT_SETTINGS, ...(fresh ? {} : row.settings) },
      activity: fresh ? null : row.activity,
      breakout: fresh ? null : row.breakout,
    };
    await work(draft, m);
    row.sessionKey = key;
    row.settings = draft.settings;
    row.activity = draft.activity;
    row.breakout = draft.breakout;
    row.version = (row.version ?? 0) + 1;
    row.updatedBy = actorUserId;
    const saved = await repo.save(row);
    return this.view(schedule.id, saved, key);
  }

  /** Có bản ghi hình đang chạy của buổi học hay không. */
  hasLiveRecording(m: EntityManager, scheduleId: string) {
    return m.getRepository(LiveKitRecordingEntity).existsBy({
      scheduleId,
      status: In(LIVE_RECORDING_STATUSES),
      deletedAt: IsNull(),
    });
  }

  /** Payload phát cho cả lớp; quá lớn thì chỉ gửi version. */
  notifyPayload(state: LiveState) {
    const full = {
      event: 'live-state:changed' as const,
      scheduleId: state.scheduleId,
      state,
    };
    return JSON.stringify(full).length < LIVE_STATE_NOTIFY_LIMIT
      ? full
      : {
          event: 'live-state:changed' as const,
          scheduleId: state.scheduleId,
          version: state.version,
        };
  }

  private view(
    scheduleId: string,
    row: ClassroomLiveStateEntity | null,
    key: string,
  ): LiveState {
    const now = new Date();
    const current = row && row.sessionKey === key ? row : null;
    return {
      scheduleId,
      version: row?.version ?? 0,
      serverNow: now.toISOString(),
      settings: { ...DEFAULT_SETTINGS, ...(current?.settings ?? {}) },
      activity: normalizeActivity(current?.activity ?? null, now),
      breakout: current?.breakout ?? null,
    };
  }
}
