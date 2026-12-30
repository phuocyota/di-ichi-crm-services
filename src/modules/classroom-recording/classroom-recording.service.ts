import {
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  OnModuleInit,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { isUUID } from 'class-validator';
import type { EgressInfo } from 'livekit-server-sdk';
import { randomUUID } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { stat, statfs, unlink } from 'node:fs/promises';
import { posix, resolve, sep } from 'node:path';
import { UserType } from 'src/common/enum/user-type.enum';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { BaseService } from 'src/common/sql/base.service';
import {
  EntityManager,
  In,
  IsNull,
  Not,
  QueryFailedError,
  Repository,
} from 'typeorm';
import { LiveClassroomService } from '../live-classroom/live-classroom.service';
import { isBreakoutOpen } from '../live-classroom/classroom-live-state.service';
import { LiveKitEgressService } from '../livekit/livekit-egress.service';
import { LiveKitRecordingEntity } from '../livekit/livekit-recording.entity';
import {
  applyEgressInfo,
  isLiveRecording,
  LIVE_RECORDING_STATUSES,
} from '../livekit/livekit-recording-state';
import { LiveKitSessionStoreService } from '../livekit/livekit-session-store.service';
import { LiveKitSessionEntity } from '../livekit/livekit-session.entity';
import { LiveKitWebhookService } from '../livekit/livekit-webhook.service';
import {
  LiveKitRecordingStatus,
  LiveKitSessionStatus,
} from '../livekit/livekit.enum';
import { ScheduleEntity } from '../schedule/schedule.entity';
import { UserAccountEntity } from '../user-account/user-account.entity';
import {
  classroomRecordingConfig,
  recordingFilePath,
  type ClassroomRecordingConfig,
} from './classroom-recording.config';
import {
  signPlaybackToken,
  verifyPlaybackToken,
  type PlaybackPurpose,
} from './classroom-recording-token';

export type RecordingViewStatus =
  'starting' | 'active' | 'stopping' | 'completed' | 'failed';

/** Bản ghi trả cho client: không lộ egress_id, đường dẫn file hay URL nội bộ. */
export function toRecordingView(recording: LiveKitRecordingEntity) {
  const live = isLiveRecording(recording.status);
  const started = recording.startedAt?.getTime();
  const ended = recording.endedAt?.getTime();
  return {
    id: recording.id,
    scheduleId: recording.scheduleId ?? null,
    status: (live && recording.stopRequestedAt
      ? 'stopping'
      : recording.status) as RecordingViewStatus,
    createdAt: recording.createdAt,
    startedAt: recording.startedAt ?? null,
    endedAt: recording.endedAt ?? null,
    durationSeconds: recording.durationMs
      ? Math.round(Number(recording.durationMs) / 1000)
      : started && ended
        ? Math.round((ended - started) / 1000)
        : null,
    sizeBytes: recording.sizeBytes ? Number(recording.sizeBytes) : null,
    error:
      recording.status === LiveKitRecordingStatus.FAILED
        ? recording.errorMessage || 'Ghi hình thất bại'
        : null,
    canPlay:
      recording.status === LiveKitRecordingStatus.COMPLETED &&
      !!recording.filePath &&
      !recording.deletedAt,
  };
}

const LIVE_CONSTRAINT = 'uq_livekit_recording_live_session';
/** Không hỏi lại Egress khi bản ghi vừa được cập nhật (webhook thường đến trước). */
const REFRESH_AFTER_MS = 15_000;

/**
 * Ghi hình lớp học online bằng LiveKit Egress (Room Composite ra MP4).
 * Mọi thao tác chia thành các DB phase ngắn đã commit và lời gọi Egress ở giữa:
 * không gọi LiveKit khi đang giữ transaction/khoá dòng.
 */
@Injectable()
export class ClassroomRecordingService
  extends BaseService
  implements OnModuleInit
{
  private readonly logger = new Logger(ClassroomRecordingService.name);

  constructor(
    private readonly classroom: LiveClassroomService,
    private readonly store: LiveKitSessionStoreService,
    private readonly egress: LiveKitEgressService,
    @InjectRepository(LiveKitRecordingEntity)
    private readonly recordingRepo: Repository<LiveKitRecordingEntity>,
    private readonly webhook: LiveKitWebhookService,
  ) {
    super();
  }

  onModuleInit() {
    this.webhook.onTrackPublished = (roomName, identity) =>
      this.autoStart(roomName, identity);
  }

  /**
   * Tự ghi hình khi giáo viên chính phát mic/camera/màn hình. Mỗi track gọi lại một lần nên
   * các trường hợp bị từ chối (đang ghi, không phải giáo viên chính, đã bấm dừng) là bình thường.
   */
  async autoStart(roomName: string, identity: string) {
    if (!classroomRecordingConfig().enabled) return;
    const userId = /^user-(.+)$/.exec(identity)?.[1];
    if (!isUUID(userId)) return;
    try {
      const target = await this.store.phase(async (m) => {
        const session = await m
          .getRepository(LiveKitSessionEntity)
          .findOneBy({ roomName });
        const account = await m
          .getRepository(UserAccountEntity)
          .findOneBy({ id: userId });
        return session && account?.staffId ? { session, account } : null;
      });
      if (!target) return;
      await this.start(
        target.session.scheduleId,
        {
          userId: target.account.id,
          userType: UserType.TEACHER,
          tokenVersion: target.account.tokenVersion,
        },
        true,
      );
    } catch (error) {
      if (
        error instanceof ConflictException ||
        error instanceof ForbiddenException
      )
        return;
      this.logger.error(`Không tự ghi hình được ${roomName}: ${String(error)}`);
    }
  }

  /** Trạng thái ghi hình hiện tại của buổi học (null khi không ghi). */
  async current(scheduleId: string, user: JwtPayload) {
    const config = classroomRecordingConfig();
    if (!config.enabled)
      return { enabled: false, canManage: false, recording: null };
    const { canManage, recording } = await this.store.phase(async (m) => {
      const access = await this.classroom.recordingAccess(scheduleId, user);
      const live = await this.repo(m).findOne({
        where: {
          scheduleId,
          status: In(LIVE_RECORDING_STATUSES),
          deletedAt: IsNull(),
        },
        order: { createdAt: 'DESC' },
      });
      return { canManage: access.canManage, recording: live };
    });
    const fresh = recording ? await this.refresh(recording, config) : null;
    return {
      enabled: true,
      canManage,
      recording: fresh ? toRecordingView(fresh) : null,
    };
  }

  async start(scheduleId: string, user: JwtPayload, auto = false) {
    const config = this.requireEnabled();
    this.store.assertTransportSafe();
    await this.assertStorage(config);
    const { recording, roomName } = await this.store
      .phase(async (m) => {
        const { canManage } = await this.classroom.recordingAccess(
          scheduleId,
          user,
        );
        if (!canManage)
          throw new ForbiddenException(
            'Chỉ giáo viên chính hoặc Admin được ghi hình',
          );
        const session = await m
          .getRepository(LiveKitSessionEntity)
          .findOneBy({ scheduleId });
        if (
          !session ||
          session.finalizedAt ||
          session.status !== LiveKitSessionStatus.ACTIVE
        )
          throw new ConflictException('Lớp học chưa bắt đầu hoặc đã kết thúc');
        // Egress ghép tiếng cả phòng: không ghi hình khi đang chia nhóm.
        if (await isBreakoutOpen(m, scheduleId, session))
          throw new ConflictException('Không thể ghi hình khi đang chia nhóm');
        const repo = this.repo(m);
        // Đã có người chủ động dừng trong buổi này: không tự ghi lại.
        if (
          auto &&
          (await repo.findOneBy({
            livekitSessionId: session.id,
            stoppedBy: Not(IsNull()),
          }))
        )
          throw new ConflictException('Buổi học đã được dừng ghi hình');
        const live = await repo.findOneBy({
          livekitSessionId: session.id,
          status: In(LIVE_RECORDING_STATUSES),
          deletedAt: IsNull(),
        });
        if (live) {
          if (!this.abandoned(live, config))
            throw new ConflictException('Lớp học đang được ghi hình');
          this.markFailed(live, 'Egress không khởi động kịp');
          await repo.save(live);
        }
        const id = randomUUID();
        const reserved = await repo.save(
          repo.create({
            id,
            livekitSessionId: session.id,
            scheduleId,
            scopeBranchId: session.scopeBranchId,
            status: LiveKitRecordingStatus.STARTING,
            filePath: recordingFilePath(scheduleId, id),
            startedBy: user.userId,
            createdBy: user.userId,
          }),
        );
        return { recording: reserved, roomName: session.roomName };
      })
      .catch((error: unknown) => {
        if (this.isLiveConflict(error))
          throw new ConflictException('Lớp học đang được ghi hình');
        throw error;
      });

    let info: EgressInfo;
    try {
      info = await this.egress.startRoomComposite(
        roomName,
        posix.join(config.egressRoot, recording.filePath!),
        config.layout,
      );
    } catch (error) {
      await this.patchRecording(recording.id, (row) => {
        if (row.egressId || !isLiveRecording(row.status)) return false;
        this.markFailed(row, 'Không thể bắt đầu ghi hình');
        return true;
      });
      throw error;
    }
    const saved = await this.patchRecording(recording.id, (row) => {
      row.egressId ??= info.egressId;
      applyEgressInfo(row, info);
      return true;
    });
    return toRecordingView(saved ?? recording);
  }

  async stop(scheduleId: string, recordingId: string, user: JwtPayload) {
    this.requireEnabled();
    this.store.assertTransportSafe();
    const recording = await this.store.phase(async (m) => {
      const { canManage } = await this.classroom.recordingAccess(
        scheduleId,
        user,
      );
      if (!canManage)
        throw new ForbiddenException(
          'Chỉ giáo viên chính hoặc Admin được dừng ghi hình',
        );
      const repo = this.repo(m);
      const row = await repo.findOneBy({
        id: recordingId,
        scheduleId,
        deletedAt: IsNull(),
      });
      if (!row) throw new NotFoundException('Không tìm thấy bản ghi');
      if (!isLiveRecording(row.status)) return row;
      if (!row.egressId)
        throw new ConflictException(
          'Bản ghi đang khởi động, vui lòng thử lại sau giây lát',
        );
      row.stopRequestedAt ??= new Date();
      row.stoppedBy = user.userId;
      row.updatedBy = user.userId;
      return repo.save(row);
    });
    if (!isLiveRecording(recording.status) || !recording.egressId)
      return toRecordingView(recording);

    let info: EgressInfo | null;
    try {
      info = await this.egress.stop(recording.egressId);
    } catch (error) {
      await this.patchRecording(recording.id, (row) => {
        if (!isLiveRecording(row.status)) return false;
        row.stopRequestedAt = null;
        return true;
      });
      throw error;
    }
    // null: egress đã dừng trước đó; webhook egress_ended sẽ chốt trạng thái.
    const saved = info
      ? await this.patchRecording(recording.id, (row) =>
          applyEgressInfo(row, info),
        )
      : null;
    return toRecordingView(saved ?? recording);
  }

  async listForSchedule(scheduleId: string, user: JwtPayload) {
    this.requireEnabled();
    const { canManage, rows } = await this.store.phase(async (m) => {
      const access = await this.classroom.recordingAccess(scheduleId, user);
      const rows = await this.repo(m).find({
        where: { scheduleId, deletedAt: IsNull() },
        order: { createdAt: 'DESC' },
        take: 50,
      });
      return { canManage: access.canManage, rows };
    });
    return rows.map((row) => ({ ...toRecordingView(row), canManage }));
  }

  /** Bản ghi các buổi học giáo viên dạy chính hoặc được phân công vào lớp. */
  async listForTeacher(user: JwtPayload, limit = 50) {
    this.requireEnabled();
    return this.store.phase(async (m) => {
      const actor = await this.classroom.recordingTeacher(user);
      const rows = await this.repo(m)
        .createQueryBuilder('r')
        .innerJoin(ScheduleEntity, 's', 's.id = r.schedule_id')
        .where('r.deleted_at IS NULL')
        .andWhere(
          '(s.teacher_id = :staffId OR EXISTS (SELECT 1 FROM class_staff cs WHERE cs.class_id = s.class_id AND cs.staff_id = :staffId))',
          { staffId: actor.staffId },
        )
        .orderBy('r.created_at', 'DESC')
        .limit(limit)
        .getMany();
      const scheduleIds = [
        ...new Set(rows.map((row) => row.scheduleId).filter(Boolean)),
      ] as string[];
      const schedules = scheduleIds.length
        ? await m.getRepository(ScheduleEntity).find({
            where: { id: In(scheduleIds) },
            relations: { class: { course: true } },
          })
        : [];
      const byId = new Map(schedules.map((item) => [item.id, item]));
      return rows.map((row) => {
        const schedule = byId.get(row.scheduleId!);
        return {
          ...toRecordingView(row),
          className: schedule?.class?.name ?? null,
          courseName: schedule?.class?.course?.name ?? null,
          scheduleStartAt: schedule?.startAt ?? null,
          scheduleEndAt: schedule?.endAt ?? null,
          canManage: schedule?.teacherId === actor.staffId,
        };
      });
    });
  }

  /** Link phát/tải ngắn hạn: thẻ <video> không gửi được header Authorization. */
  async playbackUrl(
    recordingId: string,
    user: JwtPayload,
    purpose: PlaybackPurpose = 'playback',
  ) {
    const config = this.requireEnabled();
    const recording = await this.store.phase(async (m) => {
      const row = await this.findVisible(m, recordingId);
      await this.classroom.recordingAccess(row.scheduleId!, user);
      return row;
    });
    if (!toRecordingView(recording).canPlay)
      throw new ConflictException('Bản ghi chưa sẵn sàng để xem');
    const { token, expiresAt } = signPlaybackToken(
      { sub: user.userId, rid: recording.id, purpose },
      config.playbackTtlSeconds,
    );
    const action = purpose === 'download' ? 'download' : 'stream';
    return {
      url: `/classroom-recordings/${recording.id}/${action}?token=${encodeURIComponent(token)}`,
      expiresAt,
    };
  }

  async remove(recordingId: string, user: JwtPayload) {
    const config = this.requireEnabled();
    const recording = await this.store.phase(async (m) => {
      const row = await this.findVisible(m, recordingId);
      const { canManage } = await this.classroom.recordingAccess(
        row.scheduleId!,
        user,
      );
      if (!canManage)
        throw new ForbiddenException(
          'Chỉ giáo viên chính hoặc Admin được xoá bản ghi',
        );
      if (isLiveRecording(row.status))
        throw new ConflictException('Dừng ghi hình trước khi xoá bản ghi');
      row.deletedAt = new Date();
      row.updatedBy = user.userId;
      return this.repo(m).save(row);
    });
    if (recording.filePath) {
      try {
        await unlink(this.resolveFile(config, recording.filePath));
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== 'ENOENT')
          this.logger.warn(
            `Không xoá được file bản ghi ${recording.id}: ${String(error)}`,
          );
      }
    }
    return { id: recording.id, deleted: true };
  }

  /** Mở file cho route công khai; xác thực bằng token phát/tải. */
  async openForPlayback(
    recordingId: string,
    token: string | undefined,
    purpose: PlaybackPurpose,
  ) {
    const config = this.requireEnabled();
    const claims = verifyPlaybackToken(token);
    if (!claims || claims.rid !== recordingId || claims.purpose !== purpose)
      throw new ForbiddenException(
        'Liên kết xem bản ghi không hợp lệ hoặc đã hết hạn',
      );
    const recording = await this.recordingRepo.findOneBy({
      id: recordingId,
      status: LiveKitRecordingStatus.COMPLETED,
      deletedAt: IsNull(),
    });
    if (!recording?.filePath)
      throw new NotFoundException('Không tìm thấy bản ghi');
    const path = this.resolveFile(config, recording.filePath);
    const info = await stat(path).catch(() => null);
    if (!info?.isFile() || info.size === 0)
      throw new NotFoundException('File bản ghi không còn trên máy chủ');
    return {
      size: info.size,
      startedAt: recording.startedAt ?? recording.createdAt,
      open: (range: { start: number; end: number }) =>
        createReadStream(path, range),
    };
  }

  private requireEnabled() {
    const config = classroomRecordingConfig();
    if (!config.enabled)
      throw new NotFoundException('Chức năng ghi hình lớp học chưa được bật');
    return config;
  }

  private async assertStorage(config: ClassroomRecordingConfig) {
    const info = await statfs(config.localRoot).catch(() => null);
    if (!info)
      throw new ServiceUnavailableException(
        'Thư mục lưu bản ghi chưa sẵn sàng',
      );
    if (Number(info.bavail) * Number(info.bsize) < config.minFreeBytes)
      throw new ServiceUnavailableException(
        'Máy chủ không đủ dung lượng để ghi hình',
      );
  }

  /** Đồng bộ lười với Egress khi webhook bị lỡ (bản ghi treo ở trạng thái đang ghi). */
  private async refresh(
    recording: LiveKitRecordingEntity,
    config: ClassroomRecordingConfig,
  ) {
    if (!isLiveRecording(recording.status)) return recording;
    if (!recording.egressId) {
      if (!this.abandoned(recording, config)) return recording;
      return (
        (await this.patchRecording(recording.id, (row) => {
          if (row.egressId || !isLiveRecording(row.status)) return false;
          this.markFailed(row, 'Egress không khởi động kịp');
          return true;
        })) ?? recording
      );
    }
    if (Date.now() - recording.updatedAt.getTime() < REFRESH_AFTER_MS)
      return recording;
    let info: EgressInfo | null;
    try {
      info = await this.egress.find(recording.egressId);
    } catch {
      return recording;
    }
    if (!info) return recording;
    return (
      (await this.patchRecording(recording.id, (row) =>
        applyEgressInfo(row, info),
      )) ?? recording
    );
  }

  /** Một DB phase ngắn: tải lại bản ghi, áp thay đổi, lưu khi `change` trả true. */
  private patchRecording(
    id: string,
    change: (row: LiveKitRecordingEntity) => boolean,
  ): Promise<LiveKitRecordingEntity | null> {
    return this.store.phase(async (m) => {
      const repo = this.repo(m);
      const row = await repo.findOneBy({ id });
      if (!row) return null;
      return change(row) ? repo.save(row) : row;
    });
  }

  private async findVisible(m: EntityManager, id: string) {
    const row = await this.repo(m).findOneBy({ id, deletedAt: IsNull() });
    if (!row?.scheduleId) throw new NotFoundException('Không tìm thấy bản ghi');
    return row;
  }

  private abandoned(
    recording: LiveKitRecordingEntity,
    config: ClassroomRecordingConfig,
  ) {
    return (
      recording.status === LiveKitRecordingStatus.STARTING &&
      !recording.egressId &&
      Date.now() - recording.createdAt.getTime() > config.startTimeoutMs
    );
  }

  private markFailed(recording: LiveKitRecordingEntity, message: string) {
    recording.status = LiveKitRecordingStatus.FAILED;
    recording.errorMessage = message;
    recording.endedAt = new Date();
    if (recording.startedAt && recording.endedAt < recording.startedAt)
      recording.endedAt = recording.startedAt;
  }

  private resolveFile(config: ClassroomRecordingConfig, relative: string) {
    const full = resolve(config.localRoot, relative);
    if (!full.startsWith(config.localRoot + sep))
      throw new NotFoundException('Không tìm thấy bản ghi');
    return full;
  }

  private isLiveConflict(error: unknown) {
    return (
      error instanceof QueryFailedError &&
      (error.driverError as { constraint?: string } | undefined)?.constraint ===
        LIVE_CONSTRAINT
    );
  }

  private repo(m: EntityManager) {
    return m.getRepository(LiveKitRecordingEntity);
  }
}
