import { isAdministrator } from 'src/common/branch-scope/administrator';
import { CLASSROOM_CHANGES_CHANNEL } from 'src/realtime/realtime-events.service';
import { OnlineRoomCleanupService } from '../livekit/online-room-cleanup.service';
import {
  generationRoomName,
  intentsOf,
  legacyRoomName,
  launchOf,
  liveStartingLease,
  enqueueCleanup,
  retireRoom,
} from '../livekit/online-room-state';
import {
  ConflictException,
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { isUUID } from 'class-validator';
import { randomUUID } from 'node:crypto';
import { TrackSource } from 'livekit-server-sdk';
import { UserType } from 'src/common/enum/user-type.enum';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { BaseService } from 'src/common/sql/base.service';
import { EntityManager, In, Repository } from 'typeorm';
import { ClassStaffEntity } from '../class-staff/class-staff.entity';
import { EnrollmentEntity } from '../enrollment/enrollment.entity';
import { LiveKitSessionStoreService } from '../livekit/livekit-session-store.service';
import { LiveKitService } from '../livekit/livekit.service';
import { ScheduleEntity } from '../schedule/schedule.entity';
import { ScheduleStatus } from '../schedule/schedule.enum';
import { UserAccountEntity } from '../user-account/user-account.entity';
import { UserStatus } from '../user-account/user-account.enum';
import { PortalRecordEntity } from '../portal/portal-record.entity';
import { ClassroomParticipantPermissionEntity } from './classroom-participant-permission.entity';
import { OnlineScheduleQueryDto } from './dto/online-schedule-query.dto';
import { UpdateClassroomPermissionDto } from './dto/update-classroom-permission.dto';
import { ClassroomActor, ClassroomPermissions } from './live-classroom.types';

import { onlineFlag, onlineManagedEnabled } from './online-classroom-flags';
import { LiveKitSessionEntity } from '../livekit/livekit-session.entity';
import { LiveKitSessionStatus } from '../livekit/livekit.enum';
import { OnlineSessionParticipantEntity } from '../livekit/online-session-participant.entity';
import { afterOnlineCommit } from '../livekit/online-classroom-commit.subscriber';
import {
  UpdateOnlineSessionDto,
  OnlineAdmissionDto,
  EndOnlineSessionDto,
} from './dto/online-session.dto';

const TEACHER_PERMISSIONS: ClassroomPermissions = {
  canUseMic: true,
  canUseCamera: true,
  canShareScreen: true,
  canWriteBoard: true,
  canControlBoard: true,
};

const STUDENT_PERMISSIONS: ClassroomPermissions = {
  canUseMic: true,
  canUseCamera: true,
  canShareScreen: false,
  canWriteBoard: false,
  canControlBoard: false,
};

@Injectable()
export class LiveClassroomService extends BaseService {
  private onlineAccessCacheReady = false;
  private readonly onlineAccess = new Map<
    string,
    { until: number; banEnabled: boolean }
  >();
  setOnlineAccessCacheReady(ready: boolean) {
    this.onlineAccessCacheReady = ready;
    this.onlineAccess.clear();
  }
  invalidateOnlineAccess(scheduleId: string) {
    for (const key of this.onlineAccess.keys())
      if (key.startsWith(scheduleId + ':')) this.onlineAccess.delete(key);
  }
  async retryPendingCleanup() {
    return this.roomCleanup.retryPending();
  }

  constructor(
    @InjectRepository(ScheduleEntity)
    private readonly scheduleRepo: Repository<ScheduleEntity>,
    @InjectRepository(UserAccountEntity)
    private readonly userRepo: Repository<UserAccountEntity>,
    @InjectRepository(EnrollmentEntity)
    private readonly enrollmentRepo: Repository<EnrollmentEntity>,
    @InjectRepository(ClassStaffEntity)
    private readonly classStaffRepo: Repository<ClassStaffEntity>,
    @InjectRepository(ClassroomParticipantPermissionEntity)
    private readonly permissionRepo: Repository<ClassroomParticipantPermissionEntity>,
    private readonly liveKitService: LiveKitService,
    private readonly liveKitSessionStore: LiveKitSessionStoreService,
    private readonly roomCleanup: OnlineRoomCleanupService,
  ) {
    super();
  }

  async join(scheduleId: string, user: JwtPayload) {
    const { schedule, actor } = await this.liveKitSessionStore.phase(() =>
      this.authorizeSchedule(scheduleId, user),
    );
    if (onlineManagedEnabled()) return this.joinOnline(schedule, actor);
    const persisted = await this.liveKitSessionStore.phase(() =>
      this.liveKitSessionStore.getBySchedule(scheduleId),
    );
    if (persisted?.finalizedAt)
      throw new ForbiddenException('Buổi học đã kết thúc');
    if (persisted && launchOf(persisted))
      return this.joinOnline(schedule, actor);
    this.assertJoinWindow(schedule);
    const isHost =
      actor.role === 'teacher' && schedule.teacherId === actor.staffId;
    if (isHost) {
      await this.liveKitSessionStore.phase(() =>
        this.ensureTeacherConfirmed(schedule, actor.userId),
      );
    } else {
      this.assertTeacherConfirmed(schedule);
    }
    const permissions = await this.liveKitSessionStore.phase(() =>
      this.getPermissions(scheduleId, actor),
    );
    const room = this.roomName(scheduleId);
    if (isHost) {
      await this.ensureLiveKitRoom(schedule, actor.userId);
    } else {
      await this.assertLiveKitRoomExists(room);
    }
    const identity = this.identity(actor.userId);
    const tokenResult = await this.liveKitService.createParticipantToken({
      room,
      identity,
      name: actor.displayName,
      canSubscribe: true,
      canPublishData: true,
      canPublishSources: this.publishSources(permissions),
    });
    // Client cần identity giáo viên chính (lọc media khi chia nhóm, ưu tiên khung hình).
    const host = isHost
      ? null
      : await this.liveKitSessionStore.phase(() =>
          this.userRepo.findOneBy({ staffId: schedule.teacherId }),
        );

    return {
      serverUrl: tokenResult.serverUrl,
      room,
      scheduleId,
      identity,
      displayName: actor.displayName,
      role: actor.role,
      isHost,
      token: tokenResult.token,
      expiresAt: tokenResult.expiresAt,
      permissions,
      hostIdentity: isHost ? identity : host ? this.identity(host.id) : null,
    };
  }

  private sessionStatus(session: LiveKitSessionEntity | null) {
    return session?.finalizedAt
      ? 'ended'
      : session?.status === LiveKitSessionStatus.ACTIVE
        ? 'active'
        : session?.status === LiveKitSessionStatus.ENDED
          ? 'interrupted'
          : 'not_started';
  }

  private isAdmin(user: JwtPayload) {
    return isAdministrator(user.userType);
  }
  private async sessionAccess(scheduleId: string, user: JwtPayload) {
    if (!this.isAdmin(user))
      return this.authorizeSchedule(scheduleId, user, true);
    const schedule = await this.scheduleRepo.findOneBy({ id: scheduleId });
    if (!schedule) throw new NotFoundException('Không tìm thấy buổi học');
    if (
      user.userType !== UserType.SUPER_ADMIN &&
      (!user.branchId || user.branchId !== schedule.branchId)
    )
      throw new ForbiddenException('Buổi học thuộc chi nhánh khác');
    return { schedule, actor: null };
  }

  /**
   * Quyền ghi hình: giáo viên được phân công lớp (hoặc Admin cùng chi nhánh) xem bản ghi;
   * chỉ giáo viên chính của buổi học hoặc Admin được bắt đầu/dừng/xoá. Học viên không có quyền.
   */
  async recordingAccess(scheduleId: string, user: JwtPayload) {
    const { schedule, actor } = await this.sessionAccess(scheduleId, user);
    if (actor?.role === 'student')
      throw new ForbiddenException('Học viên không xem được bản ghi lớp học');
    const isHost =
      actor?.role === 'teacher' && actor.staffId === schedule.teacherId;
    return { schedule, actor, canManage: isHost || this.isAdmin(user) };
  }

  /** Giáo viên đang đăng nhập (đã kiểm tra tài khoản còn hoạt động). */
  async recordingTeacher(user: JwtPayload) {
    const actor = await this.resolveActor(user);
    if (actor.role !== 'teacher' || !actor.staffId)
      throw new ForbiddenException('Chỉ giáo viên xem được bản ghi lớp học');
    return actor;
  }

  async getOnlineSession(scheduleId: string, user: JwtPayload) {
    const { schedule, actor } = await this.sessionAccess(scheduleId, user);
    const session = await this.liveKitSessionStore.getBySchedule(scheduleId);
    const details = await this.scheduleRepo.findOne({
      where: { id: scheduleId },
      relations: { class: { course: true }, teacher: true },
    });
    const participant =
      session && actor
        ? await this.scheduleRepo.manager
            .getRepository(OnlineSessionParticipantEntity)
            .findOneBy({ livekitSessionId: session.id, userId: actor.userId })
        : null;
    const availability = this.joinAvailability(schedule, new Date());
    const isHost =
      actor?.role === 'teacher' && actor.staffId === schedule.teacherId;
    const ended =
      onlineFlag('ONLINE_SESSION_LIFECYCLE_ENABLED') && !!session?.finalizedAt;
    const removed =
      onlineFlag('ONLINE_KICK_BAN_ENABLED') &&
      participant?.admissionStatus === 'removed';
    const active = this.sessionStatus(session) === 'active';
    return {
      scheduleId,
      classId: schedule.classId,
      className: details?.class?.name ?? null,
      courseName: details?.class?.course?.name ?? null,
      teacherName: details?.teacher?.name ?? null,
      startAt: schedule.startAt,
      endAt: schedule.endAt,
      scheduleStatus: schedule.status,
      session: {
        status: this.sessionStatus(session),
        startedAt: session?.startedAt ?? null,
        endedAt: session?.endedAt ?? null,
        endedReason: session?.endedReason ?? null,
        waitingRoomEnabled:
          onlineFlag('ONLINE_WAITING_ROOM_ENABLED') &&
          !!session?.waitingRoomEnabled,
      },
      me: {
        role: actor?.role ?? 'admin',
        isHost,
        canStart:
          isHost &&
          availability.canJoin &&
          !ended &&
          schedule.status !== ScheduleStatus.CONFLICT,
        canJoin:
          !!actor &&
          availability.canJoin &&
          !ended &&
          !removed &&
          (isHost || active),
        joinReason: ended
          ? 'Buổi học đã kết thúc'
          : removed
            ? 'Bạn đã được mời ra khỏi lớp'
            : (availability.joinReason ??
              (!isHost && !active ? 'Giáo viên chưa bắt đầu lớp học' : null)),
        admissionStatus: participant?.admissionStatus ?? 'admitted',
      },
      features: {
        lifecycle: onlineFlag('ONLINE_SESSION_LIFECYCLE_ENABLED'),
        kickBan: onlineFlag('ONLINE_KICK_BAN_ENABLED'),
      },
    };
  }

  async configureOnlineSession(
    scheduleId: string,
    dto: UpdateOnlineSessionDto = {},
    user: JwtPayload,
  ) {
    if (
      !onlineFlag('ONLINE_SESSION_LIFECYCLE_ENABLED') &&
      !onlineFlag('ONLINE_WAITING_ROOM_ENABLED')
    )
      throw new NotFoundException('Không tìm thấy chức năng');
    const { actor } = await this.sessionAccess(scheduleId, user);
    await this.liveKitSessionStore.withLockedSession(
      scheduleId,
      async (m, session, schedule) => {
        this.liveKitSessionStore.assertMutable(session);
        if (schedule.status === ScheduleStatus.CANCELLED)
          throw new BadRequestException('Buổi học đã bị hủy');
        if (!this.isAdmin(user) && actor?.staffId !== schedule.teacherId)
          throw new ForbiddenException('Chỉ giáo viên chính được cấu hình');
        if (
          dto.waitingRoomEnabled !== undefined &&
          !onlineFlag('ONLINE_WAITING_ROOM_ENABLED')
        )
          throw new BadRequestException('Phòng chờ chưa được bật');
        Object.assign(session, dto, { updatedBy: user.userId });
        await m.save(session);
      },
    );
    return this.getOnlineSession(scheduleId, user);
  }

  private requireLifecycle() {
    if (!onlineFlag('ONLINE_SESSION_LIFECYCLE_ENABLED'))
      throw new NotFoundException('Không tìm thấy chức năng');
  }
  async startOnlineSession(scheduleId: string, user: JwtPayload) {
    this.requireLifecycle();
    const { actor } = await this.liveKitSessionStore.phase(() =>
      this.authorizeSchedule(scheduleId, user),
    );
    await this.startRoom(scheduleId, actor);
    return this.liveKitSessionStore.phase(() =>
      this.getOnlineSession(scheduleId, user),
    );
  }

  private roomOptions(session: LiveKitSessionEntity, actor: ClassroomActor) {
    return {
      name: session.roomName,
      emptyTimeout: this.numberEnv('LIVEKIT_ROOM_EMPTY_TIMEOUT_SECONDS', 300),
      departureTimeout: this.numberEnv(
        'LIVEKIT_ROOM_DEPARTURE_TIMEOUT_SECONDS',
        300,
      ),
      maxParticipants: this.numberEnv('LIVEKIT_ROOM_MAX_PARTICIPANTS', 100),
      metadata: JSON.stringify({
        generation: launchOf(session)?.generation,
        scheduleId: session.scheduleId,
        hostIdentity: this.identity(actor.userId),
      }),
    };
  }

  private async startRoom(scheduleId: string, actor: ClassroomActor) {
    this.liveKitSessionStore.assertTransportSafe();
    if (await this.roomCleanup.quarantineInvalidClock(scheduleId))
      throw new ConflictException('Clock của session cần operator review');
    const attempt = randomUUID();
    const reserved = await this.liveKitSessionStore.withLockedSession(
      scheduleId,
      async (m, session, schedule) => {
        if (actor.role !== 'teacher' || actor.staffId !== schedule.teacherId)
          throw new ForbiddenException(
            'Chỉ giáo viên được xếp lịch mới có thể bắt đầu',
          );
        this.liveKitSessionStore.assertMutable(session);
        this.assertJoinWindow(schedule);
        if (schedule.status === ScheduleStatus.CONFLICT)
          throw new BadRequestException('Không thể mở lịch đang bị trùng');
        if (session.status === LiveKitSessionStatus.ACTIVE)
          return { session, active: true };
        let launch = launchOf(session);
        if (liveStartingLease(launch))
          throw new ConflictException(
            'Buổi học đang được bắt đầu, vui lòng thử lại',
          );
        const recovering =
          launch?.state === 'failed' &&
          !!launch.generation &&
          !intentsOf(session).some((v) => v.generation === launch!.generation);
        if (!recovering) {
          retireRoom(session, launch);
          const generation = randomUUID();
          launch = {
            generation,
            roomName: generationRoomName(scheduleId, generation),
            roomSid: null,
            state: 'starting',
            attempt,
            at: Date.now(),
          };
          session.roomName = launch.roomName;
          session.livekitRoomSid = null;
        }
        launch = { ...launch!, state: 'starting', attempt, at: Date.now() };
        session.metadata = { ...session.metadata, launch };
        await m.save(session);
        return { session, active: false };
      },
    );
    if (reserved.active) return;
    try {
      // Reservation đã COMMIT. Webhook có thể đến trước khi CreateRoom trả về.
      const room = await this.livekitCall(() =>
        this.liveKitService.ensureRoom(
          this.roomOptions(reserved.session, actor),
        ),
      );
      await this.liveKitSessionStore.withLockedSession(
        scheduleId,
        async (m, session, schedule) => {
          this.liveKitSessionStore.assertMutable(session);
          this.assertJoinWindow(schedule);
          if (
            schedule.teacherId !== actor.staffId ||
            schedule.status === ScheduleStatus.CONFLICT
          )
            throw new ForbiddenException('Quyền bắt đầu buổi học đã thay đổi');
          const launch = launchOf(session);
          if (
            launch?.attempt !== attempt ||
            launch.generation !== launchOf(reserved.session)?.generation ||
            !liveStartingLease(launch)
          )
            throw new ConflictException('Lần bắt đầu đã được thay thế');
          if (!schedule.teacherConfirmedAt) {
            schedule.teacherConfirmedAt = new Date();
            schedule.teacherConfirmedBy = actor.userId;
          }
          schedule.livekitRoomCreatedAt ??= new Date();
          schedule.updatedBy = actor.userId;
          await m.save(schedule);
          session.status = LiveKitSessionStatus.ACTIVE;
          session.startedAt ??= new Date();
          session.startedBy ??= actor.userId;
          session.endedAt = null;
          session.endedReason = null;
          session.livekitRoomSid = room.sid;
          session.metadata = {
            ...session.metadata,
            launch: { ...launch, state: 'started', roomSid: room.sid },
          };
          await m.save(session);
          await this.notify(m, 'classroom:started', scheduleId, {
            startedAt: session.startedAt,
          });
        },
      );
    } catch (error) {
      // Nếu cập nhật DB thất bại, reservation vẫn bền vững. Retry nhận lại room từ
      // ensureRoom; không xóa room theo tên vì có thể đã có attempt mới sở hữu.
      await this.liveKitSessionStore
        .withLockedSession(scheduleId, async (m, session) => {
          const launch = launchOf(session);
          const reservedLaunch = launchOf(reserved.session)!;
          if (
            session.finalizedAt ||
            launchOf(session)?.generation !== reservedLaunch.generation ||
            launchOf(session)?.state === 'retired'
          ) {
            // Late Create của generation đã retire: new intent không dùng lại claim cũ.
            enqueueCleanup(session, {
              ...reservedLaunch,
              roomSid: reserved.session.livekitRoomSid ?? null,
            });
            await m.save(session);
          } else if (
            launch?.attempt === attempt &&
            session.status !== LiveKitSessionStatus.ACTIVE
          ) {
            session.metadata = {
              ...session.metadata,
              launch: { ...launchOf(session), state: 'failed' },
            };
            await m.save(session);
          }
        })
        .catch(() => undefined); // DB down: lease 60s cho phép phục hồi sau restart.
      throw error;
    }
  }

  async endOnlineSession(
    scheduleId: string,
    dto: EndOnlineSessionDto = {},
    user: JwtPayload,
  ) {
    this.requireLifecycle();
    this.liveKitSessionStore.assertTransportSafe();
    const { schedule, actor } = await this.liveKitSessionStore.phase(() =>
      this.sessionAccess(scheduleId, user),
    );
    if (
      !this.isAdmin(user) &&
      (actor?.role !== 'teacher' || actor.staffId !== schedule.teacherId)
    )
      throw new ForbiddenException(
        'Chỉ giáo viên chính hoặc Admin được kết thúc',
      );
    const reason = this.isAdmin(user) ? 'admin_ended' : 'teacher_ended';
    if (dto.reason && dto.reason !== reason)
      throw new BadRequestException('Lý do kết thúc không đúng vai trò');
    const session = await this.finalizeOnlineSession(
      scheduleId,
      user.userId,
      reason,
    );
    let cleanupFailed = false;
    // Phòng khác lỗi không được chặn cleanup generation hiện hành.
    for (let pass = 0; pass < 3; pass++) {
      const fresh = await this.liveKitSessionStore.phase(() =>
        this.liveKitSessionStore.getBySchedule(scheduleId),
      );
      if (!fresh || !intentsOf(fresh).length) break;
      cleanupFailed = false;
      for (const intent of intentsOf(fresh)) {
        try {
          await this.roomCleanup.process(scheduleId, intent.id, true);
        } catch {
          cleanupFailed = true;
        }
      }
      if (cleanupFailed) break;
    }
    const remaining = await this.liveKitSessionStore.phase(() =>
      this.liveKitSessionStore.getBySchedule(scheduleId),
    );
    if (cleanupFailed || (remaining && intentsOf(remaining).length))
      throw new ServiceUnavailableException(
        'Đã kết thúc trong DB; đang chờ dọn phòng LiveKit',
      );
    return {
      scheduleId,
      status: 'ended',
      endedAt: session.endedAt,
      attendanceFinalized: !!session.attendanceFinalizedAt,
    };
  }

  async cancelOnlineSession(
    scheduleId: string,
    actorUserId: string | undefined,
    _reason: string,
    manager: EntityManager,
  ) {
    // CRM đã khóa/cập nhật Schedule. Không tạo session cho lịch offline.
    const existing = await manager
      .getRepository(LiveKitSessionEntity)
      .findOneBy({ scheduleId });
    if (!existing) return;
    return this.finalizeOnlineSession(
      scheduleId,
      actorUserId,
      'schedule_cancelled',
      manager,
    );
  }

  async finalizeOnlineSession(
    scheduleId: string,
    actorUserId: string | undefined,
    reason: string,
    manager?: EntityManager,
  ) {
    return this.liveKitSessionStore.finalize(
      scheduleId,
      actorUserId,
      reason,
      async (m, session) => {
        await this.notify(m, 'classroom:ended', scheduleId);
        // Intent commit cùng nghiệp vụ. CRM không gọi LiveKit; End xử lý sau phase.
        const intent = retireRoom(session);
        if (!intent && !launchOf(session)?.generation) {
          enqueueCleanup(session, {
            generation: 'legacy',
            roomName: session.roomName,
            roomSid: session.livekitRoomSid ?? null,
          });
        }
        await m.save(session);
      },
      manager,
    );
  }

  private async notify(
    m: EntityManager,
    event: string,
    scheduleId: string,
    extra: Record<string, unknown> = {},
  ) {
    this.invalidateOnlineAccess(scheduleId);
    // PostgreSQL chỉ phát pg_notify sau outer commit.
    await m.query('SELECT pg_notify($1,$2)', [
      CLASSROOM_CHANGES_CHANNEL,
      JSON.stringify({ event, scheduleId, ...extra }),
    ]);
  }
  private async livekitCall<T>(work: () => Promise<T>): Promise<T> {
    try {
      return await work();
    } catch (error) {
      if (
        error instanceof ForbiddenException ||
        error instanceof BadRequestException
      )
        throw error;
      throw new ServiceUnavailableException('LiveKit tạm thời không khả dụng');
    }
  }

  private async participant(
    m: EntityManager,
    session: LiveKitSessionEntity,
    userId: string,
    role: 'teacher' | 'student',
    studentId?: string | null,
  ) {
    const repo = m.getRepository(OnlineSessionParticipantEntity);
    let row = await repo.findOneBy({ livekitSessionId: session.id, userId });
    if (!row) {
      const schedule = await m
        .getRepository(ScheduleEntity)
        .findOneByOrFail({ id: session.scheduleId });
      const enrollment = studentId
        ? await m.getRepository(EnrollmentEntity).findOneBy({
            studentId,
            classId: schedule.classId,
            isCurrent: true,
          })
        : null;
      row = repo.create({
        livekitSessionId: session.id,
        userId,
        role,
        studentId,
        enrollmentId: enrollment?.id,
        scopeBranchId: session.scopeBranchId,
        admissionStatus: 'admitted',
      });
    }
    return row;
  }

  private async joinOnline(schedule: ScheduleEntity, actor: ClassroomActor) {
    const lifecycle = onlineFlag('ONLINE_SESSION_LIFECYCLE_ENABLED');
    const isHost =
      actor.role === 'teacher' && schedule.teacherId === actor.staffId;
    if (isHost) {
      // Cờ ban độc lập vẫn dùng cơ chế mở phòng đã commit, không giữ khóa qua mạng.
      await this.startRoom(schedule.id, actor);
    }
    const read = async (m: EntityManager) => {
      const current = await m
        .getRepository(ScheduleEntity)
        .findOneByOrFail({ id: schedule.id });
      this.assertJoinWindow(current);
      const session = await m
        .getRepository(LiveKitSessionEntity)
        .findOneBy({ scheduleId: current.id });
      if (session?.finalizedAt)
        throw new ForbiddenException('Buổi học đã kết thúc');
      if (!session || session.status !== LiveKitSessionStatus.ACTIVE)
        throw new ForbiddenException('Giáo viên chưa bắt đầu lớp học');
      const participant = await this.participant(
        m,
        session,
        actor.userId,
        actor.role,
        actor.studentId,
      );
      if (
        onlineFlag('ONLINE_KICK_BAN_ENABLED') &&
        participant.admissionStatus === 'removed'
      )
        throw new ForbiddenException('Bạn đã được mời ra khỏi lớp');
      return { current, session, participant };
    };
    this.liveKitSessionStore.assertTransportSafe();
    const snapshot = await this.liveKitSessionStore.phase(read);
    const liveRoom = await this.livekitCall(() =>
      this.liveKitService.findRoom(snapshot.session.roomName),
    );
    if (!liveRoom || liveRoom.sid !== snapshot.session.livekitRoomSid) {
      await this.liveKitSessionStore.withExistingLockedSession(
        schedule.id,
        async (m, current) => {
          if (
            current.roomName === snapshot.session.roomName &&
            current.livekitRoomSid === snapshot.session.livekitRoomSid
          ) {
            current.metadata = { ...current.metadata, reconcilePending: true };
            await m.save(current);
          }
        },
      );
      throw new ForbiddenException('Phòng học đã thay đổi hoặc kết thúc');
    }
    const token = await this.liveKitSessionStore.phase(async (m) => {
      const { current, session, participant } = await read(m);
      if (session.livekitRoomSid !== snapshot.session.livekitRoomSid)
        throw new ConflictException('Phòng học đã thay đổi, vui lòng vào lại');
      // Khóa session rất ngắn, chỉ để tuần tự với End/kick và ghi participant.
      // Không khóa Schedule và không gọi LiveKit ở đây.
      const locked = await m.getRepository(LiveKitSessionEntity).findOneOrFail({
        where: { id: session.id },
        lock: { mode: 'pessimistic_read' },
      });
      if (
        locked.finalizedAt ||
        locked.status !== LiveKitSessionStatus.ACTIVE ||
        locked.livekitRoomSid !== snapshot.session.livekitRoomSid
      )
        throw new ForbiddenException('Buổi học đã kết thúc');
      // Hai tab cùng user không được tạo hai participant hoặc ghi đè lệnh cấm.
      const existing = await m
        .getRepository(OnlineSessionParticipantEntity)
        .findOneBy({ livekitSessionId: session.id, userId: actor.userId });
      if (
        existing?.admissionStatus === 'removed' &&
        onlineFlag('ONLINE_KICK_BAN_ENABLED')
      )
        throw new ForbiddenException('Bạn đã được mời ra khỏi lớp');
      if (!existing) {
        // Serialize riêng user, không serialize cả lớp; khóa advisory chỉ chứa DB work.
        await m.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [
          session.id + actor.userId,
        ]);
        if (
          !(await m
            .getRepository(OnlineSessionParticipantEntity)
            .existsBy({ livekitSessionId: session.id, userId: actor.userId }))
        )
          await m.save(participant);
      }
      const permissions = await this.getPermissions(schedule.id, actor);
      const details = await m
        .getRepository(ScheduleEntity)
        .findOne({ where: { id: current.id }, relations: { class: true } });
      const ttl = Math.min(
        this.liveKitService.getTokenTtlSeconds(),
        900,
        Math.floor(
          (new Date(
            this.joinAvailability(current, new Date()).joinClosesAt,
          ).getTime() -
            Date.now()) /
            1000,
        ),
      );
      if (ttl < 1) throw new ForbiddenException('Buổi học đã kết thúc');
      const host = await m
        .getRepository(UserAccountEntity)
        .findOneBy({ staffId: current.teacherId });
      return {
        session,
        current,
        participant: existing ?? participant,
        permissions,
        details,
        ttl,
        host,
      };
    });
    // Ký JWT local sau commit, không có transport/row locks. End sau thời điểm này
    // vẫn chặn token bằng webhook, giống một token đã cấp trước End.
    const signed = await this.liveKitService.createParticipantToken({
      room: token.session.roomName,
      identity: this.identity(actor.userId),
      name: actor.displayName,
      canSubscribe: true,
      canPublishData: true,
      canPublishSources: this.publishSources(token.permissions),
      ttlSeconds: token.ttl,
    });
    return {
      ...signed,
      room: token.session.roomName,
      scheduleId: schedule.id,
      identity: this.identity(actor.userId),
      displayName: actor.displayName,
      role: actor.role,
      isHost,
      permissions: token.permissions,
      sessionStatus: lifecycle ? this.sessionStatus(token.session) : 'active',
      className: token.details?.class?.name ?? null,
      hostIdentity: token.host ? this.identity(token.host.id) : null,
      admission: token.participant.admissionStatus,
    };
  }

  async decideAdmission(
    scheduleId: string,
    studentId: string,
    dto: OnlineAdmissionDto,
    user: JwtPayload,
  ) {
    if (!onlineFlag('ONLINE_KICK_BAN_ENABLED'))
      throw new NotFoundException('Không tìm thấy chức năng');
    const { actor } = await this.authorizeSchedule(scheduleId, user);
    if (actor.role !== 'teacher')
      throw new ForbiddenException('Chỉ giáo viên của lớp được gỡ cấm');
    if (dto.decision !== 'admit')
      throw new BadRequestException(
        'Sprint 1 chỉ hỗ trợ gỡ cấm; phòng chờ chưa được triển khai',
      );
    return this.liveKitSessionStore.withLockedSession(
      scheduleId,
      async (m, session, schedule) => {
        if (
          session.status !== LiveKitSessionStatus.ACTIVE ||
          session.finalizedAt
        )
          throw new BadRequestException('Buổi học không hoạt động');
        const account = await m
          .getRepository(UserAccountEntity)
          .findOneBy({ studentId });
        if (
          !account ||
          !(await m.getRepository(EnrollmentEntity).existsBy({
            studentId,
            classId: schedule.classId,
            isCurrent: true,
          }))
        )
          throw new NotFoundException('Học sinh không thuộc lớp này');
        const participant = await this.participant(
          m,
          session,
          account.id,
          'student',
          studentId,
        );
        participant.admissionStatus = 'admitted';
        participant.admissionDecidedAt = new Date();
        participant.admissionDecidedBy = actor.userId;
        await m.save(participant);
        // Báo học sinh đang ở màn "đã bị mời ra" và giáo viên khác; chỉ phát sau commit.
        await this.notify(m, 'classroom:admission-changed', scheduleId, {
          studentId,
          admissionStatus: participant.admissionStatus,
        });
        return { studentId, admissionStatus: participant.admissionStatus };
      },
    );
  }

  async confirmSchedule(scheduleId: string, user: JwtPayload) {
    const { schedule, actor } = await this.authorizeSchedule(scheduleId, user);
    if (actor.role !== 'teacher' || schedule.teacherId !== actor.staffId) {
      throw new ForbiddenException(
        'Chỉ giáo viên được xếp lịch mới có thể xác nhận',
      );
    }
    if (schedule.status === ScheduleStatus.CONFLICT) {
      throw new BadRequestException('Không thể xác nhận lịch đang bị trùng');
    }
    if (schedule.endAt.getTime() < Date.now()) {
      throw new BadRequestException('Không thể xác nhận buổi học đã kết thúc');
    }
    if (schedule.teacherConfirmedAt) {
      return {
        scheduleId,
        teacherConfirmedAt: schedule.teacherConfirmedAt.toISOString(),
        teacherConfirmedBy: schedule.teacherConfirmedBy,
        alreadyConfirmed: true,
      };
    }

    const confirmedAt = new Date();
    await this.scheduleRepo.update(scheduleId, {
      teacherConfirmedAt: confirmedAt,
      teacherConfirmedBy: user.userId,
      updatedBy: user.userId,
    });
    return {
      scheduleId,
      teacherConfirmedAt: confirmedAt.toISOString(),
      teacherConfirmedBy: user.userId,
      alreadyConfirmed: false,
    };
  }

  async listTeacherSchedules(user: JwtPayload, query: OnlineScheduleQueryDto) {
    const actor = await this.resolveActor(user);
    if (actor.role !== 'teacher' || !actor.staffId) {
      throw new ForbiddenException('Chỉ giáo viên được xem lịch dạy cá nhân');
    }
    const { from, to } = this.scheduleRange(query);
    const now = new Date();
    const schedules = await this.scheduleRepo
      .createQueryBuilder('schedule')
      .innerJoinAndSelect('schedule.class', 'class')
      .innerJoinAndSelect('class.course', 'course')
      .leftJoinAndSelect('schedule.room', 'room')
      .where('schedule.teacherId = :teacherId', { teacherId: actor.staffId })
      .andWhere('schedule.startAt < :to', { to })
      .andWhere('schedule.endAt > :from', { from })
      .orderBy('schedule.startAt', 'ASC')
      .getMany();

    const activeScheduleIds =
      await this.liveKitSessionStore.findActiveScheduleIds(
        schedules.map((schedule) => schedule.id),
      );
    return schedules.map((schedule) => {
      const availability = this.joinAvailability(schedule, now);
      const isConfirmed = Boolean(schedule.teacherConfirmedAt);
      return {
        scheduleId: schedule.id,
        classId: schedule.classId,
        className: schedule.class.name,
        courseName: schedule.class.course.name,
        physicalRoom: schedule.room?.name ?? null,
        startAt: schedule.startAt.toISOString(),
        endAt: schedule.endAt.toISOString(),
        status: schedule.status,
        isConfirmed,
        teacherConfirmedAt: schedule.teacherConfirmedAt?.toISOString() ?? null,
        meetingStarted: activeScheduleIds.has(schedule.id),
        canStart: availability.canJoin,
        startReason: availability.joinReason,
        // Client tự hẹn giờ tải lại đúng mốc mở/đóng lớp thay vì polling.
        joinAvailableAt: availability.joinAvailableAt,
        joinClosesAt: availability.joinClosesAt,
      };
    });
  }

  async listStudentSchedules(user: JwtPayload, query: OnlineScheduleQueryDto) {
    const actor = await this.resolveActor(user);
    if (actor.role !== 'student' || !actor.studentId) {
      throw new ForbiddenException('Chỉ học sinh được xem lịch học cá nhân');
    }

    const now = new Date();
    const { from, to } = this.scheduleRange(query);

    const schedules = await this.scheduleRepo
      .createQueryBuilder('schedule')
      .innerJoinAndSelect('schedule.class', 'class')
      .innerJoinAndSelect('class.course', 'course')
      .innerJoinAndSelect('schedule.teacher', 'teacher')
      .leftJoinAndSelect('schedule.room', 'room')
      .innerJoin(
        EnrollmentEntity,
        'enrollment',
        'enrollment.classId = schedule.classId AND enrollment.studentId = :studentId AND enrollment.isCurrent = true',
        { studentId: actor.studentId },
      )
      .where('schedule.startAt < :to', { to })
      .andWhere('schedule.endAt > :from', { from })
      .orderBy('schedule.startAt', 'ASC')
      .getMany();

    const activeScheduleIds =
      await this.liveKitSessionStore.findActiveScheduleIds(
        schedules.map((schedule) => schedule.id),
      );
    return schedules.map((schedule) => {
      const availability = this.joinAvailability(schedule, now);
      const isConfirmed = Boolean(schedule.teacherConfirmedAt);
      const meetingStarted = activeScheduleIds.has(schedule.id);
      return {
        scheduleId: schedule.id,
        classId: schedule.classId,
        className: schedule.class.name,
        courseName: schedule.class.course.name,
        teacherName: schedule.teacher.name,
        physicalRoom: schedule.room?.name ?? null,
        startAt: schedule.startAt.toISOString(),
        endAt: schedule.endAt.toISOString(),
        status: schedule.status,
        ...availability,
        isConfirmed,
        meetingStarted,
        canJoin: availability.canJoin && isConfirmed && meetingStarted,
        joinReason:
          availability.canJoin && !isConfirmed
            ? 'Giáo viên chưa xác nhận lịch'
            : availability.canJoin && !meetingStarted
              ? 'Giáo viên chưa bắt đầu lớp học'
              : availability.joinReason,
      };
    });
  }

  async listParticipants(scheduleId: string, user: JwtPayload) {
    const { schedule, actor } = await this.authorizeSchedule(scheduleId, user);
    if (actor.role !== 'teacher') {
      throw new ForbiddenException('Chỉ giáo viên được xem danh sách lớp');
    }

    const enrollments = await this.enrollmentRepo.find({
      where: { classId: schedule.classId, isCurrent: true },
      relations: { student: true },
      order: { student: { name: 'ASC' } },
    });
    const studentIds = enrollments.map((item) => item.studentId);
    const [accounts, permissionEntities] = studentIds.length
      ? await Promise.all([
          this.userRepo.find({ where: { studentId: In(studentIds) } }),
          this.permissionRepo.find({
            where: { scheduleId, studentId: In(studentIds) },
          }),
        ])
      : [[], []];
    const accountByStudentId = new Map(
      accounts.map((account) => [account.studentId, account]),
    );
    const permissionByStudentId = new Map(
      permissionEntities.map((permission) => [
        permission.studentId,
        permission,
      ]),
    );
    const roomName = await this.managedRoomName(scheduleId);
    const room = await this.liveKitService.findRoom(roomName);
    const connectedIdentities = new Set(
      room
        ? (await this.liveKitService.listParticipants(roomName)).map(
            (participant) => participant.identity,
          )
        : [],
    );

    return enrollments.map((enrollment) => {
      const account = accountByStudentId.get(enrollment.studentId);
      const identity = account ? this.identity(account.id) : null;
      const permission = permissionByStudentId.get(enrollment.studentId);
      return {
        studentId: enrollment.studentId,
        identity,
        displayName: enrollment.student.name,
        connected: Boolean(identity && connectedIdentities.has(identity)),
        permissions: permission
          ? this.toPermissions(permission)
          : { ...STUDENT_PERMISSIONS },
      };
    });
  }

  async kickParticipant(
    scheduleId: string,
    identity: string,
    user: JwtPayload,
  ) {
    const userId = identity.startsWith('user-') ? identity.slice(5) : '';
    if (!isUUID(userId)) throw new BadRequestException('identity không hợp lệ');
    const { schedule, actor } = await this.authorizeSchedule(scheduleId, user);
    if (actor.role !== 'teacher') {
      throw new ForbiddenException('Chỉ giáo viên được kick học sinh');
    }
    const account = await this.userRepo.findOneBy({ id: userId });
    if (
      !account?.studentId ||
      account.staffId ||
      !(await this.enrollmentRepo.existsBy({
        classId: schedule.classId,
        studentId: account.studentId,
        isCurrent: true,
      }))
    ) {
      throw new NotFoundException('Học sinh không thuộc lớp này');
    }
    const canonicalIdentity = this.identity(account.id);
    if (onlineFlag('ONLINE_KICK_BAN_ENABLED')) {
      return this.liveKitSessionStore.withLockedSession(
        scheduleId,
        async (m, session) => {
          this.liveKitSessionStore.assertMutable(session);
          const participant = await this.participant(
            m,
            session,
            account.id,
            'student',
            account.studentId,
          );
          participant.admissionStatus = 'removed';
          participant.admissionDecidedAt = new Date();
          participant.admissionDecidedBy = actor.userId;
          await m.save(participant);
          const response = {
            scheduleId,
            identity: canonicalIdentity,
            removed: false,
            admissionStatus: 'removed',
          };
          afterOnlineCommit(m.queryRunner!, async () => {
            try {
              response.removed = await this.liveKitService.removeParticipant(
                session.roomName,
                canonicalIdentity,
              );
            } catch {
              throw new ServiceUnavailableException(
                'Đã lưu lệnh cấm; LiveKit chưa ngắt được kết nối',
              );
            }
          });
          await this.notify(m, 'classroom:participant-kicked', scheduleId, {
            identity: canonicalIdentity,
          });
          return response;
        },
      );
    }
    const removed = await this.liveKitService.removeParticipant(
      await this.managedRoomName(scheduleId),
      canonicalIdentity,
    );
    return { scheduleId, identity: canonicalIdentity, removed };
  }

  async updateStudentPermissions(
    scheduleId: string,
    studentId: string,
    dto: UpdateClassroomPermissionDto,
    user: JwtPayload,
  ) {
    if (!Object.keys(dto).length) {
      throw new BadRequestException('Cần cung cấp ít nhất một quyền');
    }
    const { schedule, actor } = await this.authorizeSchedule(scheduleId, user);
    if (actor.role !== 'teacher') {
      throw new ForbiddenException('Chỉ giáo viên được thay đổi quyền');
    }
    const enrolled = await this.enrollmentRepo.existsBy({
      classId: schedule.classId,
      studentId,
      isCurrent: true,
    });
    if (!enrolled) throw new NotFoundException('Học sinh không thuộc lớp này');
    const account = await this.userRepo.findOneBy({ studentId });
    if (!account) {
      throw new NotFoundException('Học sinh chưa có tài khoản');
    }

    let entity = await this.permissionRepo.findOneBy({ scheduleId, studentId });
    if (!entity) {
      entity = this.permissionRepo.create({
        scheduleId,
        studentId,
        ...STUDENT_PERMISSIONS,
        createdBy: user.userId,
      });
    }
    if (dto.canControlBoard === true && dto.canWriteBoard === false) {
      throw new BadRequestException(
        'Quyền điều khiển bảng yêu cầu quyền viết bảng',
      );
    }
    Object.assign(entity, dto, { updatedBy: user.userId });
    // Điều khiển bảng bao hàm viết bảng: bật điều khiển thì bật viết, tắt viết thì tắt điều khiển.
    if (dto.canControlBoard === true) entity.canWriteBoard = true;
    if (dto.canWriteBoard === false) entity.canControlBoard = false;
    // Cả hai chế độ đều chỉ gọi LiveKit sau outer commit, không giữ khóa dòng khi gọi ra ngoài.
    return this.liveKitSessionStore.phase(async (m) => {
      const saved = await m
        .getRepository(ClassroomParticipantPermissionEntity)
        .save(entity);
      const permissions = this.toPermissions(saved),
        identity = this.identity(account.id);
      const roomName = await this.managedRoomName(scheduleId);
      afterOnlineCommit(m.queryRunner!, () =>
        this.updateConnectedParticipant(
          scheduleId,
          identity,
          permissions,
          roomName,
        ),
      );
      return { scheduleId, identity, permissions };
    });
  }

  async authorizeSchedule(
    scheduleId: string,
    user: JwtPayload,
    allowCancelled = false,
  ) {
    const schedule = await this.scheduleRepo.findOne({
      where: { id: scheduleId },
    });
    if (!schedule) throw new NotFoundException('Không tìm thấy buổi học');
    if (!allowCancelled && schedule.status === ScheduleStatus.CANCELLED) {
      throw new ForbiddenException('Buổi học đã bị hủy');
    }

    const actor = await this.resolveActor(user);
    if (actor.role === 'student') {
      const enrolled = await this.enrollmentRepo.existsBy({
        classId: schedule.classId,
        studentId: actor.studentId,
        isCurrent: true,
      });
      if (!enrolled)
        throw new ForbiddenException('Bạn không thuộc lớp học này');
    } else {
      const assigned =
        schedule.teacherId === actor.staffId ||
        (await this.classStaffRepo.existsBy({
          classId: schedule.classId,
          staffId: actor.staffId,
        }));
      if (!assigned) {
        throw new ForbiddenException('Bạn không được phân công vào lớp này');
      }
    }
    return { schedule, actor };
  }

  async authorizeRealtime(scheduleId: string, user: JwtPayload) {
    const result = await this.authorizeSchedule(scheduleId, user);
    this.assertJoinWindow(result.schedule);
    const key = scheduleId + ':' + user.userId;
    const cached = this.onlineAccess.get(key);
    const banEnabled = onlineFlag('ONLINE_KICK_BAN_ENABLED');
    if (
      !cached ||
      cached.until <= Date.now() ||
      cached.banEnabled !== banEnabled
    ) {
      const session = await this.liveKitSessionStore.getBySchedule(scheduleId);
      if (session?.finalizedAt)
        throw new ForbiddenException('Buổi học đã kết thúc');
      if (session && banEnabled) {
        const participant = await this.scheduleRepo.manager
          .getRepository(OnlineSessionParticipantEntity)
          .findOneBy({
            livekitSessionId: session.id,
            userId: result.actor.userId,
          });
        if (participant?.admissionStatus === 'removed')
          throw new ForbiddenException('Bạn đã được mời ra khỏi lớp');
      }
      // Chỉ cache khi subscriber khỏe; fallback DB khi mất LISTEN hoặc sau 1 giây.
      if (this.onlineAccessCacheReady) {
        if (this.onlineAccess.size >= 10000) this.onlineAccess.clear();
        this.onlineAccess.set(key, { until: Date.now() + 1000, banEnabled });
      }
    }
    return result;
  }

  async validateLessonPresentation(
    scheduleId: string,
    user: JwtPayload,
    data: unknown,
  ) {
    if (!user.branchId) throw new ForbiddenException('Thiếu phạm vi chi nhánh');
    const { schedule, actor } = await this.authorizeRealtime(scheduleId, user);
    if (actor.role !== 'teacher' || actor.staffId !== schedule.teacherId)
      throw new ForbiddenException(
        'Chỉ giáo viên phụ trách buổi học được trình chiếu',
      );
    if (!data || typeof data !== 'object' || Array.isArray(data))
      throw new BadRequestException('Dữ liệu trình chiếu không hợp lệ');
    const { planId, slideIndex, revision } = data as Record<string, unknown>;
    if (planId === null) return { classId: schedule.classId, data: null };
    if (
      typeof planId !== 'string' ||
      !isUUID(planId) ||
      !Number.isSafeInteger(slideIndex) ||
      (slideIndex as number) < 0 ||
      !Number.isSafeInteger(revision) ||
      (revision as number) < 0
    )
      throw new BadRequestException('Giáo án hoặc slide không hợp lệ');
    const record = await this.scheduleRepo.manager
      .getRepository(PortalRecordEntity)
      .findOneBy({
        id: planId,
        kind: 'teacher-plan',
        classId: schedule.classId,
        ownerId: actor.userId,
        scopeBranchId: user.branchId,
      });
    const plan = record?.content.plan;
    if (
      !record ||
      record.content.status !== 'ready' ||
      !plan ||
      plan.editorMode === 'elearning'
    )
      throw new ForbiddenException('Giáo án chưa được chia sẻ cho lớp học này');
    if ((plan.revision || 0) !== revision)
      throw new BadRequestException('Giáo án đã thay đổi. Vui lòng tải lại');
    const count = plan.pages?.length || plan.blocks?.length || 0;
    if ((slideIndex as number) >= count)
      throw new BadRequestException('Slide không tồn tại trong giáo án');
    return {
      classId: schedule.classId,
      data: {
        planId,
        slideIndex: slideIndex as number,
        revision,
      },
    };
  }

  async getPermissions(scheduleId: string, actor: ClassroomActor) {
    if (actor.role === 'teacher') return { ...TEACHER_PERMISSIONS };
    const entity = await this.permissionRepo.findOneBy({
      scheduleId,
      studentId: actor.studentId,
    });
    return entity ? this.toPermissions(entity) : { ...STUDENT_PERMISSIONS };
  }

  private async managedRoomName(scheduleId: string) {
    return (
      (await this.liveKitSessionStore.getBySchedule(scheduleId))?.roomName ??
      this.roomName(scheduleId)
    );
  }

  roomName(scheduleId: string) {
    return legacyRoomName(scheduleId);
  }

  socketRoom(scheduleId: string) {
    return `schedule:${scheduleId}`;
  }

  private async resolveActor(user: JwtPayload): Promise<ClassroomActor> {
    const account = await this.userRepo.findOne({
      where: { id: user.userId },
      relations: { staff: true, student: true },
    });
    if (!account || account.status !== UserStatus.ACTIVE || account.lockedAt)
      throw new ForbiddenException('Tài khoản không hoạt động');
    const person =
      user.userType === UserType.STUDENT ? account.student : account.staff;
    if (
      !person ||
      person.deletedAt ||
      person.status.toLowerCase() !== 'active' ||
      (user.branchId && person.branchId !== user.branchId)
    )
      throw new ForbiddenException('Quyền lớp học đã thay đổi');
    if ((user.tokenVersion ?? 0) !== Number(account.tokenVersion ?? 0))
      throw new ForbiddenException('Phiên đăng nhập đã hết hiệu lực');

    if (user.userType === UserType.STUDENT && account.student) {
      return {
        userId: account.id,
        role: 'student',
        studentId: account.student.id,
        displayName: account.student.name,
      };
    }
    if (user.userType === UserType.TEACHER && account.staff) {
      return {
        userId: account.id,
        role: 'teacher',
        staffId: account.staff.id,
        displayName: account.staff.name,
      };
    }
    throw new ForbiddenException('Tài khoản không có vai trò lớp học hợp lệ');
  }

  private assertJoinWindow(schedule: ScheduleEntity) {
    const availability = this.joinAvailability(schedule, new Date());
    if (!availability.canJoin) {
      throw new ForbiddenException(availability.joinReason);
    }
  }

  private assertTeacherConfirmed(schedule: ScheduleEntity) {
    if (!schedule.teacherConfirmedAt) {
      throw new ForbiddenException('Giáo viên chưa xác nhận lịch');
    }
  }

  private async ensureTeacherConfirmed(
    schedule: ScheduleEntity,
    actorUserId: string,
  ) {
    if (schedule.teacherConfirmedAt) return;
    if (schedule.status === ScheduleStatus.CONFLICT) {
      throw new BadRequestException('Không thể mở lịch đang bị trùng');
    }
    if (schedule.endAt.getTime() < Date.now()) {
      throw new BadRequestException('Không thể mở buổi học đã kết thúc');
    }
    const confirmedAt = new Date();
    await this.scheduleRepo.update(schedule.id, {
      teacherConfirmedAt: confirmedAt,
      teacherConfirmedBy: actorUserId,
      updatedBy: actorUserId,
    });
    schedule.teacherConfirmedAt = confirmedAt;
    schedule.teacherConfirmedBy = actorUserId;
  }

  private joinAvailability(schedule: ScheduleEntity, now: Date) {
    const earlyMinutes = this.numberEnv('LIVEKIT_JOIN_EARLY_MINUTES', 0);
    const lateMinutes = this.numberEnv('LIVEKIT_JOIN_LATE_MINUTES', 30);
    const joinAvailableAt = new Date(
      schedule.startAt.getTime() - earlyMinutes * 60000,
    );
    const joinClosesAt = new Date(
      schedule.endAt.getTime() + lateMinutes * 60000,
    );

    if (schedule.status === ScheduleStatus.CANCELLED) {
      return {
        canJoin: false,
        joinAvailableAt: joinAvailableAt.toISOString(),
        joinClosesAt: joinClosesAt.toISOString(),
        joinReason: 'Buổi học đã bị hủy',
      };
    }
    if (now < joinAvailableAt) {
      return {
        canJoin: false,
        joinAvailableAt: joinAvailableAt.toISOString(),
        joinClosesAt: joinClosesAt.toISOString(),
        joinReason: 'Chưa đến giờ tham gia',
      };
    }
    if (now > joinClosesAt) {
      return {
        canJoin: false,
        joinAvailableAt: joinAvailableAt.toISOString(),
        joinClosesAt: joinClosesAt.toISOString(),
        joinReason: 'Buổi học đã kết thúc',
      };
    }
    return {
      canJoin: true,
      joinAvailableAt: joinAvailableAt.toISOString(),
      joinClosesAt: joinClosesAt.toISOString(),
      joinReason: null,
    };
  }

  private publishSources(permissions: ClassroomPermissions) {
    const sources: TrackSource[] = [];
    if (permissions.canUseCamera) sources.push(TrackSource.CAMERA);
    if (permissions.canUseMic) sources.push(TrackSource.MICROPHONE);
    if (permissions.canShareScreen) {
      sources.push(TrackSource.SCREEN_SHARE, TrackSource.SCREEN_SHARE_AUDIO);
    }
    return sources;
  }

  private scheduleRange(query: OnlineScheduleQueryDto) {
    const now = new Date();
    const from = query.from
      ? new Date(query.from)
      : new Date(now.getTime() - 86400000);
    const to = query.to
      ? new Date(query.to)
      : new Date(now.getTime() + 30 * 86400000);
    if (from >= to) throw new BadRequestException('from phải nhỏ hơn to');
    return { from, to };
  }

  private async ensureLiveKitRoom(
    schedule: ScheduleEntity,
    actorUserId: string,
  ) {
    const roomName = this.roomName(schedule.id);
    let room = await this.liveKitService.findRoom(roomName);
    if (!room) {
      if (new Date() > schedule.endAt) {
        throw new ForbiddenException('Buổi học đã kết thúc');
      }
      room = await this.liveKitService.ensureRoom({
        name: roomName,
        emptyTimeout: this.numberEnv('LIVEKIT_ROOM_EMPTY_TIMEOUT_SECONDS', 300),
        departureTimeout: this.numberEnv(
          'LIVEKIT_ROOM_DEPARTURE_TIMEOUT_SECONDS',
          300,
        ),
        maxParticipants: this.numberEnv('LIVEKIT_ROOM_MAX_PARTICIPANTS', 100),
        metadata: JSON.stringify({ scheduleId: schedule.id }),
      });
    }
    await this.liveKitSessionStore.phase(async () => {
      await this.liveKitSessionStore.markRoomActive({
        scheduleId: schedule.id,
        roomName,
        roomSid: room.sid,
        actorUserId,
        metadata: { scheduleId: schedule.id },
      });
      if (!schedule.livekitRoomCreatedAt) {
        const createdAt = new Date();
        await this.scheduleRepo.update(schedule.id, {
          livekitRoomCreatedAt: createdAt,
        });
        schedule.livekitRoomCreatedAt = createdAt;
      }
    });
  }

  private async assertLiveKitRoomExists(roomName: string) {
    const room = await this.liveKitService.findRoom(roomName);
    if (!room) {
      throw new ForbiddenException('Giáo viên chưa bắt đầu lớp học');
    }
  }

  private async updateConnectedParticipant(
    scheduleId: string,
    identity: string,
    permissions: ClassroomPermissions,
    capturedRoomName?: string,
  ) {
    await this.liveKitService.updateParticipantIfConnected(
      capturedRoomName ?? (await this.managedRoomName(scheduleId)),
      identity,
      {
        canSubscribe: true,
        canPublishData: true,
        canPublish: this.publishSources(permissions).length > 0,
        canPublishSources: this.publishSources(permissions),
      },
    );
  }

  private toPermissions(entity: ClassroomParticipantPermissionEntity) {
    return {
      canUseMic: entity.canUseMic,
      canUseCamera: entity.canUseCamera,
      canShareScreen: entity.canShareScreen,
      canWriteBoard: entity.canWriteBoard,
      canControlBoard: entity.canControlBoard,
    };
  }

  private identity(userId: string) {
    return `user-${userId}`;
  }

  private numberEnv(name: string, fallback: number) {
    const value = Number(process.env[name]);
    return Number.isFinite(value) && value >= 0 ? value : fallback;
  }
}
