import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { isUUID } from 'class-validator';
import { TrackSource } from 'livekit-server-sdk';
import { UserType } from 'src/common/enum/user-type.enum';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { BaseService } from 'src/common/sql/base.service';
import { In, Repository } from 'typeorm';
import { ClassStaffEntity } from '../class-staff/class-staff.entity';
import { EnrollmentEntity } from '../enrollment/enrollment.entity';
import { LiveKitSessionStoreService } from '../livekit/livekit-session-store.service';
import { LiveKitService } from '../livekit/livekit.service';
import { ScheduleEntity } from '../schedule/schedule.entity';
import { ScheduleStatus } from '../schedule/schedule.enum';
import { UserAccountEntity } from '../user-account/user-account.entity';
import { UserStatus } from '../user-account/user-account.enum';
import { ClassroomParticipantPermissionEntity } from './classroom-participant-permission.entity';
import { OnlineScheduleQueryDto } from './dto/online-schedule-query.dto';
import { UpdateClassroomPermissionDto } from './dto/update-classroom-permission.dto';
import { ClassroomActor, ClassroomPermissions } from './live-classroom.types';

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
  ) {
    super();
  }

  async join(scheduleId: string, user: JwtPayload) {
    const { schedule, actor } = await this.authorizeSchedule(scheduleId, user);
    this.assertJoinWindow(schedule);
    const isHost =
      actor.role === 'teacher' && schedule.teacherId === actor.staffId;
    if (isHost) {
      await this.ensureTeacherConfirmed(schedule, actor.userId);
    } else {
      this.assertTeacherConfirmed(schedule);
    }
    const permissions = await this.getPermissions(scheduleId, actor);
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
    };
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
    const roomName = this.roomName(scheduleId);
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
    const removed = await this.liveKitService.removeParticipant(
      this.roomName(scheduleId),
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
    Object.assign(entity, dto, { updatedBy: user.userId });
    const saved = await this.permissionRepo.save(entity);
    const permissions = this.toPermissions(saved);
    const identity = this.identity(account.id);
    await this.updateConnectedParticipant(scheduleId, identity, permissions);
    return { scheduleId, identity, permissions };
  }

  async authorizeSchedule(scheduleId: string, user: JwtPayload) {
    const schedule = await this.scheduleRepo.findOne({
      where: { id: scheduleId },
    });
    if (!schedule) throw new NotFoundException('Không tìm thấy buổi học');
    if (schedule.status === ScheduleStatus.CANCELLED) {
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
    return result;
  }

  async getPermissions(scheduleId: string, actor: ClassroomActor) {
    if (actor.role === 'teacher') return { ...TEACHER_PERMISSIONS };
    const entity = await this.permissionRepo.findOneBy({
      scheduleId,
      studentId: actor.studentId,
    });
    return entity ? this.toPermissions(entity) : { ...STUDENT_PERMISSIONS };
  }

  roomName(scheduleId: string) {
    return `schedule-${scheduleId}`;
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
  ) {
    await this.liveKitService.updateParticipantIfConnected(
      this.roomName(scheduleId),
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
