import { randomUUID } from 'crypto';
import { DataType, newDb } from 'pg-mem';
import { DataSource } from 'typeorm';
import { Reflector } from '@nestjs/core';
import type { ExecutionContext } from '@nestjs/common';
import { CrmService } from 'src/crm/crm.service';
import { UserType } from 'src/common/enum/user-type.enum';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { StudentStatus } from 'src/common/enum/student-status.enum';
import { CRM_ENTITIES, CRM_ENTITY_MAP as E } from '../entities';
import { CRM_RESOURCES } from '../resource-definitions';
import { ScheduleStatus } from '../schedule/schedule.enum';
import { UserStatus } from '../user-account/user-account.enum';
import {
  HomeworkLearnerEntity,
  HomeworkLessonEntity,
} from '../homework/homework-lesson.entity';
import { HomeworkStatus } from '../homework/homework.enum';
import { HomeworkSubmissionStatus } from '../homework-submission/homework-submission.enum';
import { PermissionGuard } from '../permission/permission.guard';
import { Permission } from '../permission/permission.decorator';
import { PortalReadScopePolicies } from './portal-read-scope.policy';

describe('Giáo viên đọc GET CRUD theo phạm vi lớp được phân công', () => {
  let db: DataSource, crm: CrmService, teacher: JwtPayload, pupil: JwtPayload;
  const ids: Record<string, string> = {};
  let studentUser: JwtPayload | undefined;
  beforeAll(async () => {
    const memory = newDb({ autoCreateForeignKeyIndices: true });
    memory.public.registerFunction({
      name: 'current_database',
      implementation: () => 'scope_test',
    });
    memory.public.registerFunction({
      name: 'version',
      implementation: () => 'PostgreSQL 16',
    });
    memory.public.registerFunction({
      name: 'uuid_generate_v4',
      returns: DataType.uuid,
      impure: true,
      implementation: randomUUID,
    });
    memory.public.registerFunction({
      name: 'quote_ident',
      args: [DataType.text],
      returns: DataType.text,
      implementation: (v: string) => v,
    });
    memory.public.registerFunction({
      name: 'obj_description',
      args: [DataType.regclass, DataType.text],
      returns: DataType.text,
      implementation: () => null,
    });
    db = memory.adapters.createTypeormDataSource({
      type: 'postgres',
      entities: CRM_ENTITIES,
      synchronize: true,
    }) as DataSource;
    await db.initialize();
    crm = new CrmService(db, CRM_RESOURCES, E);
    new PortalReadScopePolicies(crm);

    const branch = await db
      .getRepository(E.branch)
      .save({ code: 'B', name: 'Branch', status: 'active' });
    const room = await db.getRepository(E.room).save({
      branchId: branch.id,
      code: 'R1',
      name: 'Phòng 1',
      capacity: 20,
      status: 'active',
    });
    const staff = async (code: string) =>
      db.getRepository(E.staff).save({
        code,
        name: `GV ${code}`,
        branchId: branch.id,
        type: 'TEACHER',
        status: 'active',
        phone: '0900000000',
      });
    const mine = await staff('T1'),
      other = await staff('T2');
    const account = await db.getRepository(E.userAccount).save({
      staffId: mine.id,
      email: 't1@test.local',
      passwordHash: 'x',
      status: UserStatus.ACTIVE,
    });
    const otherAccount = await db.getRepository(E.userAccount).save({
      staffId: other.id,
      email: 't2@test.local',
      passwordHash: 'x',
      status: UserStatus.ACTIVE,
    });
    teacher = { userId: account.id, userType: UserType.TEACHER };
    const course = await db
      .getRepository(E.course)
      .save({ code: 'C', name: 'Khóa', status: 'active' });
    for (const [key, owner] of [
      ['A', mine],
      ['B', other],
    ] as const) {
      const cls = await db.getRepository(E.class).save({
        code: `CLS-${key}`,
        name: `Lớp ${key}`,
        courseId: course.id,
        maxSize: 20,
        startDate: '2026-01-01',
        endDate: '2027-01-01',
        status: 'active',
      });
      ids[`class${key}`] = cls.id;
      await db
        .getRepository(E.classStaff)
        .save({ classId: cls.id, staffId: owner.id, role: 'teacher' });
      const pupil = await db.getRepository(E.student).save({
        code: `S-${key}`,
        name: `Học sinh ${key}`,
        branchId: branch.id,
        status: StudentStatus.ACTIVE,
        phone: '0911111111',
        address: 'Địa chỉ riêng',
      });
      ids[`student${key}`] = pupil.id;
      if (key === 'A') {
        const pupilAccount = await db.getRepository(E.userAccount).save({
          studentId: pupil.id,
          email: 'sa@test.local',
          passwordHash: 'x',
          status: UserStatus.ACTIVE,
        });
        studentUser = { userId: pupilAccount.id, userType: UserType.STUDENT };
      }
      await db.getRepository(E.studentCertificate).save({
        studentId: pupil.id,
        courseId: course.id,
        title: `Chứng chỉ ${key}`,
        status: 'issued',
      } as never);
      await db.getRepository(E.enrollment).save({
        classId: cls.id,
        studentId: pupil.id,
        enrolledAt: '2026-01-01',
        status: 'active',
        isCurrent: true,
      });
      const schedule = await db.getRepository(E.schedule).save({
        classId: cls.id,
        teacherId: owner.id,
        roomId: room.id,
        branchId: branch.id,
        startAt: new Date(),
        endAt: new Date(Date.now() + 3600000),
        status: ScheduleStatus.ACTIVE,
      });
      ids[`schedule${key}`] = schedule.id;
      const homework = await db.getRepository(E.homework).save({
        classId: cls.id,
        title: `Bài ${key}`,
        deadline: new Date(Date.now() + 86400000),
        status: HomeworkStatus.ASSIGNED,
      });
      ids[`homework${key}`] = homework.id;
      await db.getRepository(E.homeworkSubmission).save({
        homeworkId: homework.id,
        studentId: pupil.id,
        status: HomeworkSubmissionStatus.SUBMITTED,
      });
      await db.getRepository(E.score).save({
        classId: cls.id,
        studentId: pupil.id,
        teacherId: owner.id,
        title: 'Điểm',
        subject: 'English',
        scoreDate: '2026-02-01',
        score: 8,
        maxScore: 10,
      });
    }
    pupil = studentUser!;
    // Bài theo giáo án chưa giao cho học viên A: học viên không được thấy.
    const unassigned = await db.getRepository(E.homework).save({
      classId: ids.classA,
      title: 'Bài giáo án chưa giao',
      deadline: new Date(Date.now() + 86400000),
      status: HomeworkStatus.ASSIGNED,
    });
    ids.unassignedHomework = unassigned.id;
    await db.getRepository(HomeworkLessonEntity).save({
      homeworkId: unassigned.id,
      lessonPlanId: randomUUID(),
      snapshot: { blocks: [] },
      cutoffAt: new Date(Date.now() + 86400000),
    } as never);
    await db.getRepository(HomeworkLearnerEntity).save({
      homeworkId: ids.homeworkA,
      studentId: ids.studentA,
    } as never);
    await db.getRepository(HomeworkLessonEntity).save({
      homeworkId: ids.homeworkA,
      lessonPlanId: randomUUID(),
      snapshot: { blocks: [] },
      cutoffAt: new Date(Date.now() + 86400000),
    } as never);
    for (const userId of [account.id, otherAccount.id, pupil.userId])
      await db
        .getRepository(E.notification)
        .save({ userId, type: 'info', title: 'Tin', content: 'Nội dung' });
  });
  afterAll(async () => {
    if (db?.isInitialized) await db.destroy();
  });

  const list = (resource: string, query = {}, user: JwtPayload = teacher) =>
    crm.findAll(resource, { size: 100, ...query }, user);

  it('chỉ trả dữ liệu của lớp được phân công', async () => {
    expect((await list('class')).data.map((row) => row.id)).toEqual([
      ids.classA,
    ]);
    for (const [resource, key] of [
      ['schedule', 'classId'],
      ['homework', 'classId'],
      ['score', 'classId'],
      ['enrollment', 'classId'],
    ])
      expect([
        ...new Set((await list(resource)).data.map((row) => row[key])),
      ]).toEqual([ids.classA]);
    expect(
      (await list('homeworkSubmission')).data.map((row) => row.homeworkId),
    ).toEqual([ids.homeworkA]);
    expect((await list('course')).total).toBe(1);
    // Admin/không truyền user: giữ hành vi CRUD cũ.
    expect((await crm.findAll('schedule', { size: 100 })).total).toBe(2);
  });

  it('học viên chỉ trả cột được phép và không lọc được theo cột ẩn', async () => {
    const students = (await list('student')).data;
    expect(students.map((row) => row.id)).toEqual([ids.studentA]);
    expect(Object.keys(students[0]).sort()).toEqual(
      ['avatarUrl', 'code', 'id', 'name', 'status'].sort(),
    );
    await expect(
      list('student', { phone: '0911111111' }),
    ).rejects.toMatchObject({ status: 400 });
    // Query DTO sau transform có field undefined (vd. branchId): không bị coi là bộ lọc.
    expect((await list('student', { branchId: undefined })).total).toBe(1);
  });

  it('kèm tên phòng, giáo viên và giáo án; thông báo chỉ của chính mình', async () => {
    const [schedule] = (await list('schedule')).data;
    expect(schedule).toMatchObject({ room: 'Phòng 1', teacher: 'GV T1' });
    const [homework] = (await list('homework')).data;
    expect(homework.lessonPlanId).toEqual(expect.any(String));
    const notifications = (await list('notification')).data;
    expect(notifications.map((row) => row.userId)).toEqual([teacher.userId]);
  });

  it('từ chối resource chưa khai báo scopeRead', async () => {
    await expect(list('payment')).rejects.toMatchObject({ status: 403 });
    await expect(list('staff')).rejects.toMatchObject({ status: 403 });
  });

  it('học viên chỉ đọc lớp đang học và dữ liệu của chính mình', async () => {
    const rows = async (resource: string) =>
      (await list(resource, {}, pupil)).data;
    expect((await rows('class')).map((row) => row.id)).toEqual([ids.classA]);
    expect((await rows('student')).map((row) => row.id)).toEqual([
      ids.studentA,
    ]);
    for (const resource of ['enrollment', 'score', 'studentCertificate'])
      expect((await rows(resource)).map((row) => row.studentId)).toEqual([
        ids.studentA,
      ]);
    expect((await rows('schedule')).map((row) => row.id)).toEqual([
      ids.scheduleA,
    ]);
    // Bài theo giáo án chỉ hiện khi đã giao cho học viên; bài nộp chưa trả thì ẩn điểm.
    expect((await rows('homework')).map((row) => row.id)).toEqual([
      ids.homeworkA,
    ]);
    const [submission] = await rows('homeworkSubmission');
    expect(submission).toMatchObject({ studentId: ids.studentA, score: null });
    expect((await rows('notification')).map((row) => row.userId)).toEqual([
      pupil.userId,
    ]);
    // Giáo viên vẫn thấy bài giáo án chưa giao của lớp mình.
    expect((await list('homework')).data.map((row) => row.id)).toEqual(
      expect.arrayContaining([ids.homeworkA, ids.unassignedHomework]),
    );
    await expect(list('payment', {}, pupil)).rejects.toMatchObject({
      status: 403,
    });
  });

  it('PermissionGuard chỉ mở GET có portalScoped cho giáo viên/học viên', async () => {
    class Probe {
      @Permission('schedule.read', { portalScoped: true }) scoped() {}
      @Permission('schedule.read') plain() {}
    }
    const guard = new PermissionGuard(new Reflector(), db);
    const context = (handler: keyof Probe, method = 'GET') =>
      ({
        // eslint-disable-next-line @typescript-eslint/unbound-method -- chỉ đọc metadata của handler
        getHandler: () => Probe.prototype[handler],
        getClass: () => Probe,
        switchToHttp: () => ({
          getRequest: () => ({ user: teacher, method, query: {} }),
        }),
      }) as unknown as ExecutionContext;
    await expect(guard.canActivate(context('scoped'))).resolves.toBe(true);
    await expect(guard.canActivate(context('plain'))).rejects.toMatchObject({
      status: 403,
    });
    await expect(
      guard.canActivate(context('scoped', 'POST')),
    ).rejects.toMatchObject({ status: 403 });
  });
});
