import { PortalRecordEntity } from '../portal/portal-record.entity';
import type { LessonPlanDto } from '../portal/lesson-plan.dto';
import { OnlineRoomCleanupService } from '../livekit/online-room-cleanup.service';
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
import { randomUUID } from 'crypto';
import * as jwt from 'jsonwebtoken';
import { DataType, newDb } from 'pg-mem';
import { DataSource } from 'typeorm';
import { UserType } from 'src/common/enum/user-type.enum';
import { CRM_ENTITIES, CRM_ENTITY_MAP } from '../entities';
import { LiveKitSessionStoreService } from '../livekit/livekit-session-store.service';
import { LiveKitService } from '../livekit/livekit.service';
import { ScheduleStatus } from '../schedule/schedule.enum';
import { UserStatus } from '../user-account/user-account.enum';
import { LiveClassroomService } from './live-classroom.service';

describe('LiveClassroomService integration', () => {
  let dataSource: DataSource;
  let service: LiveClassroomService;
  const removeParticipant = jest.fn().mockResolvedValue(undefined);
  let scheduleId: string;
  let studentUserId: string;
  let studentId: string;
  let teacherUserId: string;
  let outsiderUserId: string;
  let classId: string;
  let teacherId: string;
  let branchId: string;
  const liveKitRooms = new Set<string>();
  const createRoom = jest.fn(({ name }: { name: string }) => {
    liveKitRooms.add(name);
    return Promise.resolve({ name });
  });

  beforeAll(async () => {
    const database = newDb({ autoCreateForeignKeyIndices: true });
    database.public.registerFunction({
      name: 'current_database',
      implementation: () => 'live_classroom_test',
    });
    database.public.registerFunction({
      name: 'version',
      implementation: () => 'PostgreSQL 16',
    });
    database.public.registerFunction({
      name: 'uuid_generate_v4',
      returns: 'uuid',
      impure: true,
      implementation: randomUUID,
    });
    database.public.registerFunction({
      name: 'quote_ident',
      args: [DataType.text],
      returns: DataType.text,
      implementation: (value: string) => value,
    });
    database.public.registerFunction({
      name: 'obj_description',
      args: [DataType.regclass, DataType.text],
      returns: DataType.text,
      implementation: () => null,
    });
    dataSource = database.adapters.createTypeormDataSource({
      type: 'postgres',
      entities: CRM_ENTITIES,
      synchronize: true,
    }) as DataSource;
    await dataSource.initialize();

    const branch = await dataSource.getRepository(CRM_ENTITY_MAP.branch).save({
      code: 'LIVE-BRANCH',
      name: 'Cơ sở LiveKit',
      status: 'active',
    });
    branchId = branch.id;
    const course = await dataSource.getRepository(CRM_ENTITY_MAP.course).save({
      code: 'LIVE-COURSE',
      name: 'Khóa học LiveKit',
      defaultTuitionFee: 1000000,
      status: 'active',
    });
    const classEntity = await dataSource
      .getRepository(CRM_ENTITY_MAP.class)
      .save({
        code: 'LIVE-CLASS',
        courseId: course.id,
        name: 'Lớp học LiveKit',
        maxSize: 20,
        startDate: '2026-01-01',
        endDate: '2026-12-31',
        status: 'active',
      });
    classId = classEntity.id;
    const teacher = await dataSource.getRepository(CRM_ENTITY_MAP.staff).save({
      code: 'LIVE-TEACHER',
      branchId: branch.id,
      name: 'Giáo viên LiveKit',
      type: UserType.TEACHER,
      status: 'active',
    });
    teacherId = teacher.id;
    const teacherUser = await dataSource
      .getRepository(CRM_ENTITY_MAP.userAccount)
      .save({
        staffId: teacher.id,
        email: 'live-teacher@example.com',
        passwordHash: 'not-used',
        status: UserStatus.ACTIVE,
      });
    teacherUserId = teacherUser.id;

    const student = await dataSource
      .getRepository(CRM_ENTITY_MAP.student)
      .save({
        code: 'LIVE-STUDENT',
        branchId: branch.id,
        name: 'Học sinh LiveKit',
        status: 'active',
        birthDateEstimated: false,
      });
    studentId = student.id;
    const studentUser = await dataSource
      .getRepository(CRM_ENTITY_MAP.userAccount)
      .save({
        studentId: student.id,
        email: 'live-student@example.com',
        passwordHash: 'not-used',
        status: UserStatus.ACTIVE,
      });
    studentUserId = studentUser.id;
    await dataSource.getRepository(CRM_ENTITY_MAP.enrollment).save({
      studentId: student.id,
      classId: classEntity.id,
      enrolledAt: '2026-01-01',
      status: 'active',
      isCurrent: true,
    });

    const outsider = await dataSource
      .getRepository(CRM_ENTITY_MAP.student)
      .save({
        code: 'LIVE-OUTSIDER',
        branchId: branch.id,
        name: 'Học sinh ngoài lớp',
        status: 'active',
        birthDateEstimated: false,
      });
    const outsiderUser = await dataSource
      .getRepository(CRM_ENTITY_MAP.userAccount)
      .save({
        studentId: outsider.id,
        email: 'live-outsider@example.com',
        passwordHash: 'not-used',
        status: UserStatus.ACTIVE,
      });
    outsiderUserId = outsiderUser.id;

    const now = Date.now();
    const schedule = await dataSource
      .getRepository(CRM_ENTITY_MAP.schedule)
      .save({
        classId: classEntity.id,
        teacherId: teacher.id,
        branchId: branch.id,
        startAt: new Date(now - 10 * 60000),
        endAt: new Date(now + 50 * 60000),
        status: ScheduleStatus.ACTIVE,
        teacherConfirmedAt: new Date(now - 20 * 60000),
        teacherConfirmedBy: teacherUserId,
        livekitRoomCreatedAt: new Date(now - 10 * 60000),
      });
    scheduleId = schedule.id;
    liveKitRooms.add(`schedule-${scheduleId}`);

    const liveKitService = new LiveKitService();
    jest
      .spyOn(liveKitService, 'updateParticipantIfConnected')
      .mockResolvedValue(true);
    jest.spyOn(liveKitService as never, 'getRoomClient').mockReturnValue({
      listRooms: (names: string[]) =>
        Promise.resolve(
          names
            .filter((name) => liveKitRooms.has(name))
            .map((name) => ({ name })),
        ),
      createRoom,
      removeParticipant,
      listParticipants: () =>
        Promise.resolve([
          { identity: `user-${studentUserId}` },
          { identity: `user-${teacherUserId}` },
        ]),
      updateParticipant: () => Promise.resolve(),
    } as never);
    service = new LiveClassroomService(
      dataSource.getRepository(CRM_ENTITY_MAP.schedule),
      dataSource.getRepository(CRM_ENTITY_MAP.userAccount),
      dataSource.getRepository(CRM_ENTITY_MAP.enrollment),
      dataSource.getRepository(CRM_ENTITY_MAP.classStaff),
      dataSource.getRepository(CRM_ENTITY_MAP.classroomParticipantPermission),
      liveKitService,
      new LiveKitSessionStoreService(
        dataSource.getRepository(CRM_ENTITY_MAP.livekitSession),
      ),
      {} as OnlineRoomCleanupService,
    );
    process.env.LIVEKIT_API_KEY = 'test-api-key';
    process.env.LIVEKIT_API_SECRET = 'test-api-secret-with-enough-length';
    process.env.LIVEKIT_PUBLIC_URL = 'ws://localhost:7880';
  });

  afterAll(async () => {
    delete process.env.LIVEKIT_API_KEY;
    delete process.env.LIVEKIT_API_SECRET;
    delete process.env.LIVEKIT_PUBLIC_URL;
    if (dataSource?.isInitialized) await dataSource.destroy();
  });

  describe('giáo án trong phòng Live', () => {
    const teacher = () => ({
      userId: teacherUserId,
      userType: UserType.TEACHER,
      branchId,
    });
    const savePlan = async (overrides: Partial<PortalRecordEntity> = {}) =>
      dataSource.getRepository(PortalRecordEntity).save({
        kind: 'teacher-plan',
        ownerId: teacherUserId,
        classId,
        scopeBranchId: branchId,
        content: {
          status: 'ready',
          plan: {
            revision: 1,
            blocks: [{ id: randomUUID(), type: 'text', body: 'Bài học' }],
          } as LessonPlanDto,
        },
        ...overrides,
      });
    it('chỉ trình chiếu giáo án ready thuộc đúng lớp, chủ sở hữu và chi nhánh', async () => {
      const record = await savePlan();
      const data = { planId: record.id, slideIndex: 0, revision: 1 };
      await expect(
        service.validateLessonPresentation(scheduleId, teacher(), data),
      ).resolves.toEqual({ classId, data });
      await expect(
        service.validateLessonPresentation(scheduleId, teacher(), {
          planId: null,
        }),
      ).resolves.toEqual({ classId, data: null });
      const branch = await dataSource
        .getRepository(CRM_ENTITY_MAP.branch)
        .save({ code: 'LIVE-OTHER', name: 'Khác', status: 'active' });
      for (const invalid of [
        await savePlan({ classId: null }),
        await savePlan({ ownerId: studentUserId }),
        await savePlan({ scopeBranchId: branch.id }),
        await savePlan({
          content: { status: 'draft', plan: record.content.plan },
        }),
        await savePlan({
          content: {
            status: 'ready',
            plan: { ...record.content.plan!, editorMode: 'elearning' },
          },
        }),
      ]) {
        await expect(
          service.validateLessonPresentation(scheduleId, teacher(), {
            ...data,
            planId: invalid.id,
          }),
        ).rejects.toMatchObject({ status: 403 });
      }
      await expect(
        service.validateLessonPresentation(
          scheduleId,
          { ...teacher(), branchId: undefined },
          data,
        ),
      ).rejects.toMatchObject({ status: 403 });
      await expect(
        service.validateLessonPresentation(
          scheduleId,
          { userId: studentUserId, userType: UserType.STUDENT, branchId },
          data,
        ),
      ).rejects.toMatchObject({ status: 403 });
    });
    it('từ chối payload, revision và chỉ số slide không hợp lệ', async () => {
      const record = await savePlan();
      for (const data of [
        null,
        {},
        [],
        { planId: 'bad', slideIndex: 0, revision: 1 },
        { planId: record.id, slideIndex: -1, revision: 1 },
        { planId: record.id, slideIndex: 0.5, revision: 1 },
        { planId: record.id, slideIndex: 1, revision: 1 },
        { planId: record.id, slideIndex: 0, revision: 2 },
      ]) {
        await expect(
          service.validateLessonPresentation(scheduleId, teacher(), data),
        ).rejects.toMatchObject({ status: 400 });
      }
    });
  });

  it('cấp token đúng room và quyền mặc định cho học sinh thuộc lớp', async () => {
    const result = await service.join(scheduleId, {
      userId: studentUserId,
      userType: UserType.STUDENT,
    });

    expect(result).toMatchObject({
      room: `schedule-${scheduleId}`,
      identity: `user-${studentUserId}`,
      role: 'student',
      permissions: {
        canUseMic: true,
        canUseCamera: true,
        canShareScreen: false,
      },
    });
    expect(typeof result.token).toBe('string');
    const payload = jwt.decode(result.token) as { metadata?: string };
    expect(payload.metadata).toBeUndefined();
  });

  it('cấp quyền giáo viên cho người được phân công', async () => {
    const result = await service.join(scheduleId, {
      userId: teacherUserId,
      userType: UserType.TEACHER,
    });
    expect(result.role).toBe('teacher');
    expect(result.permissions).toMatchObject({
      canShareScreen: true,
      canControlBoard: true,
    });
  });

  it('từ chối học sinh không có enrollment trong lớp', async () => {
    await expect(
      service.join(scheduleId, {
        userId: outsiderUserId,
        userType: UserType.STUDENT,
      }),
    ).rejects.toMatchObject({ status: 403 });
  });

  it('tự xác nhận lịch và chỉ tạo một phòng khi giáo viên chính vào đúng giờ', async () => {
    const now = Date.now();
    const schedule = await dataSource
      .getRepository(CRM_ENTITY_MAP.schedule)
      .save({
        classId,
        teacherId,
        branchId,
        startAt: new Date(now - 1000),
        endAt: new Date(now + 60 * 60000),
        status: ScheduleStatus.UPCOMING,
      });

    await expect(
      service.join(schedule.id, {
        userId: studentUserId,
        userType: UserType.STUDENT,
      }),
    ).rejects.toThrow('Giáo viên chưa xác nhận lịch');
    const roomName = `schedule-${schedule.id}`;
    const callsBeforeStart = createRoom.mock.calls.length;
    await expect(
      service.join(schedule.id, {
        userId: teacherUserId,
        userType: UserType.TEACHER,
      }),
    ).resolves.toMatchObject({ room: roomName, role: 'teacher', isHost: true });
    await service.join(schedule.id, {
      userId: teacherUserId,
      userType: UserType.TEACHER,
    });
    expect(liveKitRooms.has(roomName)).toBe(true);
    expect(createRoom.mock.calls.length - callsBeforeStart).toBe(1);
    const savedSchedule = await dataSource
      .getRepository(CRM_ENTITY_MAP.schedule)
      .findOneByOrFail({ id: schedule.id });
    expect(savedSchedule.livekitRoomCreatedAt).toBeInstanceOf(Date);
    expect(savedSchedule.teacherConfirmedAt).toBeInstanceOf(Date);
    expect(savedSchedule.teacherConfirmedBy).toBe(teacherUserId);
    await expect(
      dataSource
        .getRepository(CRM_ENTITY_MAP.livekitSession)
        .findOneByOrFail({ scheduleId: schedule.id }),
    ).resolves.toMatchObject({
      roomName,
      status: 'active',
      createdBy: teacherUserId,
      metadata: { scheduleId: schedule.id },
    });

    await expect(
      service.join(schedule.id, {
        userId: studentUserId,
        userType: UserType.STUDENT,
      }),
    ).resolves.toMatchObject({ room: roomName, role: 'student' });
  });

  it('trả roster, trạng thái kết nối và cập nhật quyền học sinh', async () => {
    const roster = await service.listParticipants(scheduleId, {
      userId: teacherUserId,
      userType: UserType.TEACHER,
    });
    expect(roster).toContainEqual(
      expect.objectContaining({
        studentId,
        identity: `user-${studentUserId}`,
        connected: true,
        permissions: expect.objectContaining({ canUseMic: true }),
      }),
    );

    await expect(
      service.updateStudentPermissions(
        scheduleId,
        studentId,
        { canUseMic: false },
        { userId: teacherUserId, userType: UserType.TEACHER },
      ),
    ).resolves.toMatchObject({
      identity: `user-${studentUserId}`,
      permissions: expect.objectContaining({ canUseMic: false }),
    });
  });
  it('giữ ràng buộc điều khiển bảng bao hàm viết bảng', async () => {
    const teacher = { userId: teacherUserId, userType: UserType.TEACHER };
    await expect(
      service.updateStudentPermissions(
        scheduleId,
        studentId,
        { canControlBoard: true },
        teacher,
      ),
    ).resolves.toMatchObject({
      permissions: expect.objectContaining({
        canWriteBoard: true,
        canControlBoard: true,
      }),
    });
    await expect(
      service.updateStudentPermissions(
        scheduleId,
        studentId,
        { canWriteBoard: false },
        teacher,
      ),
    ).resolves.toMatchObject({
      permissions: expect.objectContaining({
        canWriteBoard: false,
        canControlBoard: false,
      }),
    });
    await expect(
      service.updateStudentPermissions(
        scheduleId,
        studentId,
        { canWriteBoard: false, canControlBoard: true },
        teacher,
      ),
    ).rejects.toMatchObject({ status: 400 });
  });
  it('preserves the join window and cancelled schedule rules', async () => {
    const repo = dataSource.getRepository(CRM_ENTITY_MAP.schedule);
    const original = await repo.findOneByOrFail({ id: scheduleId });
    const user = { userId: studentUserId, userType: UserType.STUDENT };
    const now = Date.now();
    try {
      await repo.update(scheduleId, {
        startAt: new Date(now + 86400000),
        endAt: new Date(now + 90000000),
      });
      await expect(service.join(scheduleId, user)).rejects.toMatchObject({
        status: 403,
      });
      await repo.update(scheduleId, {
        startAt: new Date(now - 90000000),
        endAt: new Date(now - 86400000),
      });
      await expect(service.join(scheduleId, user)).rejects.toMatchObject({
        status: 403,
      });
      await repo.update(scheduleId, {
        startAt: original.startAt,
        endAt: original.endAt,
        status: ScheduleStatus.CANCELLED,
      });
      await expect(service.join(scheduleId, user)).rejects.toMatchObject({
        status: 403,
      });
    } finally {
      await repo.update(scheduleId, {
        startAt: original.startAt,
        endAt: original.endAt,
        status: original.status,
      });
    }
  });

  it('kicks a student and permits a new join token', async () => {
    const identity = 'user-' + studentUserId;
    await expect(
      service.kickParticipant(scheduleId, identity, {
        userId: teacherUserId,
        userType: UserType.TEACHER,
      }),
    ).resolves.toEqual({ scheduleId, identity, removed: true });
    expect(removeParticipant).toHaveBeenCalledWith(
      'schedule-' + scheduleId,
      identity,
    );
    await expect(
      service.join(scheduleId, {
        userId: studentUserId,
        userType: UserType.STUDENT,
      }),
    ).resolves.toMatchObject({ identity });
  });

  it('rejects student actors, invalid identities and non-student or outside targets', async () => {
    const teacher = { userId: teacherUserId, userType: UserType.TEACHER };
    const before = removeParticipant.mock.calls.length;
    await expect(
      service.kickParticipant(scheduleId, 'user-' + studentUserId, {
        userId: studentUserId,
        userType: UserType.STUDENT,
      }),
    ).rejects.toMatchObject({ status: 403 });
    for (const id of [outsiderUserId, teacherUserId, randomUUID()]) {
      await expect(
        service.kickParticipant(scheduleId, 'user-' + id, teacher),
      ).rejects.toMatchObject({ status: 404 });
    }
    await expect(
      service.kickParticipant(scheduleId, 'invalid', teacher),
    ).rejects.toMatchObject({ status: 400 });
    expect(removeParticipant.mock.calls.length).toBe(before);
  });

  it('allows assigned supporting teachers but rejects outside teachers', async () => {
    const staff = await dataSource.getRepository(CRM_ENTITY_MAP.staff).save({
      code: 'KICK-TEACHER',
      branchId,
      name: 'Supporting teacher',
      type: UserType.TEACHER,
      status: 'active',
    });
    const account = await dataSource
      .getRepository(CRM_ENTITY_MAP.userAccount)
      .save({
        staffId: staff.id,
        email: 'kick-teacher@example.com',
        passwordHash: 'unused',
        status: UserStatus.ACTIVE,
      });
    const user = { userId: account.id, userType: UserType.TEACHER };
    await expect(
      service.kickParticipant(scheduleId, 'user-' + studentUserId, user),
    ).rejects.toMatchObject({ status: 403 });
    await dataSource
      .getRepository(CRM_ENTITY_MAP.classStaff)
      .save({ classId, staffId: staff.id, role: 'assistant' });
    await expect(
      service.kickParticipant(scheduleId, 'user-' + studentUserId, user),
    ).resolves.toMatchObject({ removed: true });
  });

  it('closes matching room SID once and ignores old room close events', async () => {
    const repo = dataSource.getRepository(CRM_ENTITY_MAP.livekitSession);
    const store = new LiveKitSessionStoreService(repo);
    const roomName = 'schedule-' + scheduleId;
    await store.markRoomActive({ scheduleId, roomName, roomSid: 'RM_old' });
    const endedAt = new Date('2026-09-15T01:00:00Z');
    await store.markRoomEnded(roomName, 'RM_old', endedAt);
    await store.markRoomEnded(roomName, 'RM_old', new Date());
    expect((await repo.findOneByOrFail({ scheduleId })).endedAt).toEqual(
      endedAt,
    );
    await store.markRoomActive({ scheduleId, roomName, roomSid: 'RM_new' });
    await store.markRoomEnded(roomName, 'RM_old');
    await store.markRoomEnded(roomName, '');
    expect(await repo.findOneByOrFail({ scheduleId })).toMatchObject({
      status: 'active',
      livekitRoomSid: 'RM_new',
      endedAt: null,
    });
    await store.markRoomEnded(roomName, 'RM_new');
    expect(await repo.findOneByOrFail({ scheduleId })).toMatchObject({
      status: 'ended',
    });
  });
});
