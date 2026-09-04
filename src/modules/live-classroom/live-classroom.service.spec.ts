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
  let scheduleId: string;
  let studentUserId: string;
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
    jest.spyOn(liveKitService as never, 'getRoomClient').mockReturnValue({
      listRooms: (names: string[]) =>
        Promise.resolve(
          names
            .filter((name) => liveKitRooms.has(name))
            .map((name) => ({ name })),
        ),
      createRoom,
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

  it('xác nhận lịch và chỉ tạo một phòng khi giáo viên vào đúng giờ', async () => {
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
    await expect(
      service.confirmSchedule(schedule.id, {
        userId: studentUserId,
        userType: UserType.STUDENT,
      }),
    ).rejects.toMatchObject({ status: 403 });

    const confirmation = await service.confirmSchedule(schedule.id, {
      userId: teacherUserId,
      userType: UserType.TEACHER,
    });
    expect(confirmation).toMatchObject({
      scheduleId: schedule.id,
      teacherConfirmedBy: teacherUserId,
      alreadyConfirmed: false,
    });
    await expect(
      service.confirmSchedule(schedule.id, {
        userId: teacherUserId,
        userType: UserType.TEACHER,
      }),
    ).resolves.toMatchObject({ alreadyConfirmed: true });

    await expect(
      service.join(schedule.id, {
        userId: studentUserId,
        userType: UserType.STUDENT,
      }),
    ).rejects.toThrow('Giáo viên chưa bắt đầu lớp học');

    const roomName = `schedule-${schedule.id}`;
    const callsBeforeStart = createRoom.mock.calls.length;
    await service.join(schedule.id, {
      userId: teacherUserId,
      userType: UserType.TEACHER,
    });
    await service.join(schedule.id, {
      userId: teacherUserId,
      userType: UserType.TEACHER,
    });
    expect(liveKitRooms.has(roomName)).toBe(true);
    expect(createRoom.mock.calls.length - callsBeforeStart).toBe(1);
    expect(
      (
        await dataSource
          .getRepository(CRM_ENTITY_MAP.schedule)
          .findOneByOrFail({ id: schedule.id })
      ).livekitRoomCreatedAt,
    ).toBeInstanceOf(Date);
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
});
