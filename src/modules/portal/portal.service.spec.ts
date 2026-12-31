import { BranchTransactionService } from 'src/common/branch-scope/branch-transaction.service';
import { installPgMemHttpFunctions } from '../../../test/support/pg-mem-http';
import {
  HTTP_GLOBAL_PROVIDERS,
  configureHttpApplication,
} from 'src/common/http-pipeline';
import { HomeworkLessonService } from '../homework/homework-lesson.service';
import { HomeworkLessonController } from '../homework/homework-lesson.controller';
import {
  HomeworkAnswerEntity,
  HomeworkLearnerEntity,
  HomeworkLessonEntity,
} from '../homework/homework-lesson.entity';
import type { LessonPlanDto } from './lesson-plan.dto';
import type { Server } from 'http';
import { randomUUID } from 'crypto';
import { mkdtemp, rm } from 'fs/promises';
import { tmpdir } from 'os';
import { join } from 'path';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import * as jwt from 'jsonwebtoken';
import { PortalController } from './portal.controller';
import { DataType, newDb } from 'pg-mem';
import { DataSource, EntityManager } from 'typeorm';
import { CRM_ENTITIES, CRM_ENTITY_MAP as E } from '../entities';
import { PortalService } from './portal.service';
import { PortalReadScopePolicies } from './portal-read-scope.policy';
import { CrmService } from 'src/crm/crm.service';
import { CRM_RESOURCES } from '../resource-definitions';
import { PortalRecordEntity } from './portal-record.entity';
import { UserType } from 'src/common/enum/user-type.enum';
import { UserStatus } from '../user-account/user-account.enum';
import { StudentStatus } from 'src/common/enum/student-status.enum';
import { ScheduleStatus } from '../schedule/schedule.enum';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';

describe('Portal integration: scoped and durable teacher/student workflow', () => {
  let app: INestApplication, uploadDir: string;
  const previousUploadDir = process.env.PORTAL_UPLOAD_DIR;
  const previousSecret = process.env.JWT_SECRET;
  let db: DataSource,
    crm: CrmService,
    service: PortalService,
    teacher: JwtPayload,
    student: JwtPayload,
    outsider: JwtPayload;
  let classId: string, studentId: string, scheduleId: string;
  beforeAll(async () => {
    const memory = newDb({ autoCreateForeignKeyIndices: true });
    memory.public.registerFunction({
      name: 'current_database',
      implementation: () => 'portal_test',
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
    installPgMemHttpFunctions(memory, db);
    service = new PortalService(db);
    crm = new CrmService(db, CRM_RESOURCES, E);
    new PortalReadScopePolicies(crm);
    const branch = await db
      .getRepository(E.branch)
      .save({ code: 'PORTAL', name: 'Portal', status: 'active' });
    const staff = await db.getRepository(E.staff).save({
      code: 'T1',
      name: 'Teacher',
      branchId: branch.id,
      type: 'TEACHER',
      status: 'active',
    });
    const account = await db.getRepository(E.userAccount).save({
      staffId: staff.id,
      email: 'teacher@test.local',
      passwordHash: 'not-a-real-login',
      status: UserStatus.ACTIVE,
    });
    teacher = { userId: account.id, userType: UserType.TEACHER };
    const course = await db
      .getRepository(E.course)
      .save({ code: 'C1', name: 'Course', status: 'active' });
    const cls = await db.getRepository(E.class).save({
      code: 'CLS1',
      name: 'Class',
      courseId: course.id,
      maxSize: 30,
      startDate: '2026-01-01',
      endDate: '2027-01-01',
      status: 'active',
    });
    classId = cls.id;
    await db
      .getRepository(E.classStaff)
      .save({ classId, staffId: staff.id, role: 'teacher' });
    for (let i = 0; i < 2; i++) {
      const pupil = await db.getRepository(E.student).save({
        code: `S${i}`,
        name: `Student ${i}`,
        branchId: branch.id,
        status: StudentStatus.ACTIVE,
      });
      const user = await db.getRepository(E.userAccount).save({
        studentId: pupil.id,
        email: `student${i}@test.local`,
        passwordHash: 'not-a-real-login',
        status: UserStatus.ACTIVE,
      });
      const jwt = { userId: user.id, userType: UserType.STUDENT };
      if (i === 0) {
        studentId = pupil.id;
        student = jwt;
        await db.getRepository(E.enrollment).save({
          classId,
          studentId,
          enrolledAt: '2026-01-01',
          status: 'active',
          isCurrent: true,
        });
      } else outsider = jwt;
    }
    const schedule = await db.getRepository(E.schedule).save({
      classId,
      teacherId: staff.id,
      branchId: branch.id,
      startAt: new Date(),
      endAt: new Date(Date.now() + 3600000),
      status: ScheduleStatus.ACTIVE,
    });
    scheduleId = schedule.id;
    uploadDir = await mkdtemp(join(tmpdir(), 'di-ichi-portal-test-'));
    process.env.PORTAL_UPLOAD_DIR = uploadDir;
    process.env.JWT_SECRET = 'portal-tests-only';
    const module = await Test.createTestingModule({
      controllers: [PortalController, HomeworkLessonController],
      providers: [
        ...HTTP_GLOBAL_PROVIDERS,
        BranchTransactionService,
        PortalService,
        HomeworkLessonService,
        { provide: DataSource, useValue: db },
      ],
    }).compile();
    app = module.createNestApplication();
    configureHttpApplication(app);
    await app.init();
  });
  afterAll(async () => {
    await app?.close();
    if (uploadDir?.startsWith(join(tmpdir(), 'di-ichi-portal-test-')))
      await rm(uploadDir, { recursive: true, force: true });
    if (previousUploadDir === undefined) delete process.env.PORTAL_UPLOAD_DIR;
    else process.env.PORTAL_UPLOAD_DIR = previousUploadDir;
    if (previousSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousSecret;
    if (db?.isInitialized) await db.destroy();
  });

  it('requires JWT over HTTP, validates DTOs and rejects client-injected grading fields', async () => {
    expect(
      Number(
        (
          await db
            .getRepository(E.userAccount)
            .findOneByOrFail({ id: student.userId })
        ).tokenVersion,
      ),
    ).toBe(0);
    await request(app.getHttpServer() as Server)
      .get('/portal/profile')
      .expect(401);
    const token = jwt.sign(student, process.env.JWT_SECRET!);
    await request(app.getHttpServer() as Server)
      .get('/portal/snapshot')
      .set('Authorization', `Bearer ${token}`)
      .expect(404);
    await request(app.getHttpServer() as Server)
      .get('/portal/profile')
      .set('Authorization', `Bearer ${token}`)
      .expect(200)
      .expect((res) => {
        expect((res.body as { data: { name: string } }).data.name).toBe(
          'Student 0',
        );
      });
    await request(app.getHttpServer() as Server)
      .post(`/portal/homework/${randomUUID()}/submissions`)
      .set('Authorization', `Bearer ${token}`)
      .send({ fileIds: [], note: 'A', score: 100 })
      .expect(400);
    await request(app.getHttpServer() as Server)
      .patch('/portal/lessons/not-a-uuid/progress')
      .set('Authorization', `Bearer ${token}`)
      .send({ percent: 100 })
      .expect(400);
  });
  it('GET /portal/profile và /portal/records trả đúng phần của cổng giáo viên', async () => {
    const token = jwt.sign(teacher, process.env.JWT_SECRET!);
    const full = await service.snapshot(teacher);
    await request(app.getHttpServer() as Server)
      .get('/portal/profile')
      .set('Authorization', `Bearer ${token}`)
      .expect(200)
      .expect((res) => {
        expect((res.body as { data: unknown }).data).toEqual(full.profile);
      });
    await request(app.getHttpServer() as Server)
      .get('/portal/records')
      .set('Authorization', `Bearer ${token}`)
      .expect(200)
      .expect((res) => {
        const data = (res.body as { data: Record<string, unknown> }).data;
        expect(Object.keys(data).sort()).toEqual(['files', 'records']);
        expect(data.records).toEqual(JSON.parse(JSON.stringify(full.records)));
      });
    await request(app.getHttpServer() as Server)
      .get('/portal/records')
      .expect(401);
  });
  it('đổi ảnh đại diện của chính mình và từ chối tệp không phải ảnh', async () => {
    const token = jwt.sign(teacher, process.env.JWT_SECRET!);
    const png = Buffer.from('89504e470d0a1a0a0000', 'hex');
    const send = (content: Buffer) =>
      request(app.getHttpServer() as Server)
        .post('/portal/profile/avatar')
        .set('Authorization', `Bearer ${token}`)
        .attach('file', content, 'avatar.png');
    await send(Buffer.from('<html>')).expect(400);
    await send(Buffer.alloc(5 * 1024 * 1024 + 1)).expect(413);
    expect((await service.profile(teacher)).avatarFileId).toBeNull();
    const saved = await send(png).expect(201);
    const { avatarFileId } = (saved.body as { data: { avatarFileId: string } })
      .data;
    expect((await service.profile(teacher)).avatarFileId).toBe(avatarFileId);
    expect((await service.profile(student)).avatarFileId).toBeNull();
    expect((await service.file(teacher, avatarFileId)).buffer).toEqual(png);
    await request(app.getHttpServer() as Server)
      .post('/portal/profile/avatar')
      .expect(401);
  });
  it('uploads and downloads actual bytes with authorization and shares only attached submission files', async () => {
    const token = jwt.sign(student, process.env.JWT_SECRET!);
    const uploaded = await request(app.getHttpServer() as Server)
      .post('/portal/files')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', Buffer.from('actual homework bytes'), 'answer.txt')
      .expect(201);
    const fileId = (uploaded.body as { data: { id: string } }).data.id;
    const downloaded = await request(app.getHttpServer() as Server)
      .get(`/portal/files/${fileId}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect((downloaded.body as Buffer).toString()).toBe(
      'actual homework bytes',
    );
    expect(downloaded.headers['content-disposition']).toContain('answer.txt');
    await expect(service.file(teacher, fileId)).rejects.toMatchObject({
      status: 403,
    });
    const hw = await service.homework(teacher, {
      classId,
      title: 'File homework',
      deadline: '2027-01-01',
    });
    await service.submit(student, hw.id, { note: '', fileIds: [fileId] });
    expect((await service.file(teacher, fileId)).buffer?.toString()).toBe(
      'actual homework bytes',
    );
    await expect(service.file(outsider, fileId)).rejects.toMatchObject({
      status: 403,
    });
  });
  it('stores manual scores with the real teacher identity and refuses grades above maxScore', async () => {
    const dto = {
      classId,
      studentId,
      teacherId: randomUUID(),
      title: 'Speaking',
      subject: 'English',
      scoreDate: '2026-10-29',
      score: 8,
      maxScore: 10,
    };
    const saved = await service.saveScore(teacher, dto);
    expect(saved.teacherId).toBe((await service.context(teacher)).user.staffId);
    expect(
      (await service.snapshot(student)).scores.some((s) => s.id === saved.id),
    ).toBe(true);
    await expect(service.saveScore(student, dto)).rejects.toMatchObject({
      status: 403,
    });
    await expect(
      service.saveScore(teacher, { ...dto, score: 20 }),
    ).rejects.toMatchObject({ status: 400 });
  });

  it('loads only enrolled/assigned classes and rejects cross-class mutations', async () => {
    expect((await service.snapshot(student)).classes.map((c) => c.id)).toEqual([
      classId,
    ]);
    expect((await service.snapshot(outsider)).classes).toEqual([]);
    await expect(
      service.homework(student, {
        classId,
        title: 'X',
        deadline: '2027-01-01',
      }),
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      service.saveRecord(outsider, {
        classId,
        kind: 'discussion',
        content: { title: 'X' },
      }),
    ).rejects.toMatchObject({ status: 403 });
  });
  it('persists submission, draft grading and returned grade without leaking draft marks', async () => {
    const homework = await service.homework(teacher, {
      classId,
      title: 'Homework',
      deadline: '2027-01-01',
    });
    const submission = await service.submit(student, homework.id, {
      note: 'My answer',
      fileIds: [],
    });
    await service.grade(teacher, submission.id, {
      score: 83,
      note: 'Draft feedback',
      returned: false,
    });
    let snapshot = await service.snapshot(student);
    expect(
      snapshot.submissions.find((s) => s.id === submission.id)?.score,
    ).toBeNull();
    // GET /homework-submission của học viên ẩn điểm giống cổng học tập.
    const ownSubmission = async () =>
      (
        await crm.findAll('homeworkSubmission', { size: 100 }, student)
      ).data.find((s) => s.id === submission.id);
    expect((await ownSubmission())?.score).toBeNull();
    expect(
      snapshot.records.some((r) =>
        JSON.stringify(r.content).includes('Draft feedback'),
      ),
    ).toBe(false);
    await service.grade(teacher, submission.id, {
      score: 83,
      note: 'Returned feedback',
      returned: true,
    });
    snapshot = await service.snapshot(student);
    expect(
      Number(snapshot.submissions.find((s) => s.id === submission.id)?.score),
    ).toBe(83);
    expect(Number((await ownSubmission())?.score)).toBe(83);
    expect((await service.snapshot(outsider)).submissions).toEqual([]);
    expect(
      (await crm.findAll('homeworkSubmission', { size: 100 }, outsider)).data,
    ).toEqual([]);
    await expect(
      service.submit(student, homework.id, {
        note: 'Replace graded work',
        fileIds: [],
      }),
    ).rejects.toMatchObject({ status: 400 });
  });
  it('preserves an omitted answer while replacing attachments and rejects null answers over HTTP', async () => {
    const hw = await service.homework(teacher, {
      classId,
      title: 'Resubmit',
      deadline: '2027-01-01',
    });
    const sub = await service.submit(student, hw.id, {
      note: 'X',
      fileIds: [],
    });
    const token = jwt.sign(student, process.env.JWT_SECRET!);
    const uploaded = await request(app.getHttpServer() as Server)
      .post('/portal/files')
      .set('Authorization', `Bearer ${token}`)
      .attach('file', Buffer.from('new attachment'), 'resubmit.txt')
      .expect(201);
    const fileId = (uploaded.body as { data: { id: string } }).data.id;
    await request(app.getHttpServer() as Server)
      .post(`/portal/homework/${hw.id}/submissions`)
      .set('Authorization', `Bearer ${token}`)
      .send({ fileIds: [fileId] })
      .expect(201);
    const meta = await db
      .getRepository(PortalRecordEntity)
      .findOneByOrFail({ parentId: sub.id, kind: 'submission-files' });
    expect(meta.content).toMatchObject({ text: 'X', fileIds: [fileId] });
    expect(
      (
        await db
          .getRepository(E.homeworkSubmission)
          .findOneByOrFail({ id: sub.id })
      ).note,
    ).toBe('X');
    await request(app.getHttpServer() as Server)
      .post(`/portal/homework/${hw.id}/submissions`)
      .set('Authorization', `Bearer ${token}`)
      .send({ fileIds: [fileId], note: null })
      .expect(400);
    // Attachment removal retains the original text; explicit empty text still replaces it.
    await service.submit(student, hw.id, { fileIds: [] });
    expect(
      (
        await db
          .getRepository(PortalRecordEntity)
          .findOneByOrFail({ id: meta.id })
      ).content,
    ).toMatchObject({ text: 'X', fileIds: [] });
    await service.submit(student, hw.id, { fileIds: [fileId], note: '' });
    expect(
      (
        await db
          .getRepository(PortalRecordEntity)
          .findOneByOrFail({ id: meta.id })
      ).content.text,
    ).toBe('');
    await expect(
      service.submit(student, hw.id, { fileIds: [] }),
    ).rejects.toMatchObject({ status: 400 });
  });
  it('keeps original student text after draft grading when note is omitted', async () => {
    const hw = await service.homework(teacher, {
      classId,
      title: 'Draft resubmit',
      deadline: '2027-01-01',
    });
    const sub = await service.submit(student, hw.id, {
      fileIds: [],
      note: 'Student answer',
    });
    await service.grade(teacher, sub.id, {
      score: 80,
      note: 'Teacher draft',
      returned: false,
    });
    await service.submit(student, hw.id, { fileIds: [] });
    expect(
      (
        await db
          .getRepository(E.homeworkSubmission)
          .findOneByOrFail({ id: sub.id })
      ).note,
    ).toBe('Student answer');
  });
  it('creates assigned homework, preserves closed status on HTTP edit and removes only unused homework', async () => {
    const dto = { classId, title: 'Original', deadline: '2027-01-01' };
    const hw = await service.homework(teacher, dto);
    expect(hw.status).toBe('assigned');
    const repo = db.getRepository(E.homework);
    await repo.save({ ...hw, status: 'closed' });
    await request(app.getHttpServer() as Server)
      .patch(`/portal/homework/${hw.id}`)
      .set(
        'Authorization',
        `Bearer ${jwt.sign(teacher, process.env.JWT_SECRET!)}`,
      )
      .send({ ...dto, title: 'Edited' })
      .expect(200);
    expect(await repo.findOneByOrFail({ id: hw.id })).toMatchObject({
      title: 'Edited',
      status: 'closed',
    });
    // Route xóa bài tập của portal đã bỏ.
    await request(app.getHttpServer() as Server)
      .delete(`/portal/homework/${hw.id}`)
      .set(
        'Authorization',
        `Bearer ${jwt.sign(teacher, process.env.JWT_SECRET!)}`,
      )
      .expect(404);
    expect(await repo.findOneBy({ id: hw.id })).not.toBeNull();
  });
  it.each(['initial-homework', 'locked-homework', 'locked-submission'])(
    'returns HTTP 404 without grading when data disappears at %s',
    async (missing) => {
      const hw = await service.homework(teacher, {
        classId,
        title: 'Gone',
        deadline: '2027-01-01',
      });
      const sub = await service.submit(student, hw.id, {
        fileIds: [],
        note: 'Answer',
      });
      const homeworkRepo = db.getRepository(E.homework);
      const submissions = db.getRepository(E.homeworkSubmission);
      const spy =
        missing === 'initial-homework'
          ? jest.spyOn(homeworkRepo, 'findOneBy').mockResolvedValueOnce(null)
          : jest.spyOn(db, 'transaction').mockImplementationOnce(((
              work: (manager: EntityManager) => Promise<unknown>,
            ) =>
              db.manager.transaction(async (manager: EntityManager) => {
                if (missing === 'locked-homework')
                  jest
                    .spyOn(manager.getRepository(E.homework), 'findOne')
                    .mockResolvedValueOnce(null);
                else
                  jest
                    .spyOn(
                      manager.getRepository(E.homeworkSubmission),
                      'findOneBy',
                    )
                    .mockResolvedValueOnce(null);
                return work(manager);
              })) as DataSource['transaction']);
      try {
        await request(app.getHttpServer() as Server)
          .patch(`/portal/submissions/${sub.id}/grade`)
          .set(
            'Authorization',
            `Bearer ${jwt.sign(teacher, process.env.JWT_SECRET!)}`,
          )
          .send({ score: 80, note: 'Do not save', returned: false })
          .expect(404);
      } finally {
        spy.mockRestore();
      }
      expect(
        (await submissions.findOneByOrFail({ id: sub.id })).markedBy,
      ).toBeNull();
    },
  );
  it('assigns an owned lesson snapshot, distinguishes views from answers, resumes and auto-grades without mixing assignments', async () => {
    const workflow = new HomeworkLessonService(db, service);
    const plan: LessonPlanDto = {
      title: 'Homework lesson',
      subject: 'English',
      grade: 'A1',
      duration: 15,
      status: 'draft',
      revision: 1,
      blocks: [0, 1].map((index) => ({
        id: randomUUID(),
        type: 'quiz',
        title: `Q${index}`,
        minutes: 1,
        body: 'Choose',
        url: '',
        options: ['No', 'Yes'],
        answer: 1,
        pairs: [],
        sequence: [],
      })),
    };
    const source = await db.getRepository(PortalRecordEntity).save({
      kind: 'teacher-plan',
      ownerId: teacher.userId,
      classId,
      content: { title: plan.title, status: 'draft', plan },
    });
    const assignment = {
      classId,
      lessonPlanId: source.id,
      deadline: '2027-01-01T00:00:00Z',
    };
    await expect(
      workflow.assign(teacher, {
        ...assignment,
        deadline: '2020-01-01T00:00:00Z',
      }),
    ).rejects.toMatchObject({ status: 400 });
    await expect(
      workflow.assign(teacher, { ...assignment, scheduleId: randomUUID() }),
    ).rejects.toMatchObject({ status: 400 });
    source.ownerId = outsider.userId;
    await db.getRepository(PortalRecordEntity).save(source);
    await expect(workflow.assign(teacher, assignment)).rejects.toMatchObject({
      status: 404,
    });
    source.ownerId = teacher.userId;
    await db.getRepository(PortalRecordEntity).save(source);
    const assigned = await workflow.assign(teacher, {
      classId,
      lessonPlanId: source.id,
      deadline: '2027-01-01T00:00:00Z',
    });
    const second = await workflow.assign(teacher, {
      classId,
      lessonPlanId: source.id,
      deadline: '2027-01-01T00:00:00Z',
    });
    expect(
      (await workflow.report(teacher, assigned.id)).readiness.find(
        (s) => s.key === 'unseen',
      )?.percent,
    ).toBe(100);
    expect(
      (await workflow.get(student, assigned.id)).progress.firstViewedAt,
    ).toBeNull();
    await expect(
      workflow.answer(student, assigned.id, {
        requestId: randomUUID(),
        revision: 1,
        blockId: plan.blocks[0].id,
        values: [1],
      }),
    ).rejects.toMatchObject({ status: 400 });
    const opened = await workflow.open(student, assigned.id);
    await workflow.open(student, assigned.id);
    expect(
      (await workflow.report(teacher, assigned.id)).items.find(
        (s) => s.studentId === studentId,
      )?.state,
    ).toBe('viewed');
    expect(
      (await workflow.get(student, assigned.id)).progress.firstViewedAt,
    ).toEqual(opened.firstViewedAt);
    const dto = {
      requestId: randomUUID(),
      revision: 1,
      blockId: plan.blocks[0].id,
      values: [1],
    };
    await workflow.answer(student, assigned.id, dto);
    await workflow.answer(student, assigned.id, dto);
    expect(await db.getRepository(HomeworkAnswerEntity).count()).toBe(1);
    await expect(
      workflow.answer(student, assigned.id, { ...dto, values: [0] }),
    ).rejects.toMatchObject({ status: 409 });
    expect(
      (await workflow.report(teacher, assigned.id)).items.find(
        (s) => s.studentId === studentId,
      )?.state,
    ).toBe('in_progress');
    const done = await workflow.answer(student, assigned.id, {
      requestId: randomUUID(),
      revision: 1,
      blockId: plan.blocks[1].id,
      values: [0],
    });
    expect(done).toMatchObject({
      answered: 2,
      correct: 1,
      incorrect: 1,
      score: 50,
    });
    expect(
      (await workflow.report(teacher, assigned.id)).items.find(
        (s) => s.studentId === studentId,
      )?.state,
    ).toBe('completed');
    expect((await workflow.get(student, second.id)).progress).toMatchObject({
      answered: 0,
      firstViewedAt: null,
    });
    source.content.plan.blocks[0].answer = 0;
    await db.getRepository(PortalRecordEntity).save(source);
    expect((await workflow.get(student, assigned.id)).blocks[0].answer).toBe(1);
    const report = await workflow.report(teacher, assigned.id);
    const work = await workflow.studentWork(teacher, assigned.id, studentId);
    expect(work).toMatchObject({ studentId, answered: 2, correct: 1 });
    expect(work.questions.map((q) => [q.values, q.correct])).toEqual([
      [[1], 1],
      [[0], 0],
    ]);
    await expect(
      workflow.studentWork(student, assigned.id, studentId),
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      workflow.studentWork(outsider, assigned.id, studentId),
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      workflow.studentWork(teacher, assigned.id, randomUUID()),
    ).rejects.toMatchObject({ status: 404 });
    expect(report.scoredStudents).toBe(1);
    expect(report.averageScore).toBe(50);
    expect(report.results.find((g) => g.key === 'unanswered')?.percent).toBe(0);
    expect(report.readiness.reduce((sum, g) => sum + g.percent, 0)).toBe(100);
    const snapshot = await service.snapshot(student);
    expect(snapshot.homework.find((h) => h.id === assigned.id)).toMatchObject({
      lessonPlanId: source.id,
      lessonProgress: { answered: 2, score: 50 },
    });
    expect(JSON.stringify(snapshot)).not.toContain('"snapshot"');
    // GET /homework của học viên trả cùng giáo án/tiến độ như cổng học tập.
    const listed = await crm.findAll('homework', { size: 100 }, student);
    expect(listed.data.find((h) => h.id === assigned.id)).toMatchObject({
      lessonPlanId: source.id,
      lessonProgress: { answered: 2, score: 50 },
    });
    expect(JSON.stringify(listed)).not.toContain('"snapshot"');
    await expect(
      service.submit(student, assigned.id, { fileIds: [], note: 'Bypass' }),
    ).rejects.toMatchObject({ status: 400 });
    await expect(workflow.get(outsider, assigned.id)).rejects.toMatchObject({
      status: 403,
    });
    await expect(workflow.report(student, assigned.id)).rejects.toMatchObject({
      status: 403,
    });
    await expect(
      workflow.assign(student, {
        classId,
        lessonPlanId: source.id,
        deadline: '2027-01-01T00:00:00Z',
      }),
    ).rejects.toMatchObject({ status: 403 });
    const token = jwt.sign(student, process.env.JWT_SECRET!);
    await request(app.getHttpServer() as Server)
      .post(`/portal/homework/${assigned.id}/lesson/answers`)
      .set('Authorization', `Bearer ${token}`)
      .send({ ...dto, score: 100 })
      .expect(400);
    // Time-travel fixtures only: report must exclude answers and views after the class cutoff.
    const link = await db
      .getRepository(HomeworkLessonEntity)
      .findOneByOrFail({ homeworkId: assigned.id });
    const cutoff = new Date(Date.now() - 1000);
    link.cutoffAt = cutoff;
    await db.getRepository(HomeworkLessonEntity).save(link);
    const learner = await db
      .getRepository(HomeworkLearnerEntity)
      .findOneByOrFail({ homeworkId: assigned.id, studentId });
    learner.firstViewedAt = new Date(+cutoff - 2000);
    await db.getRepository(HomeworkLearnerEntity).save(learner);
    const events = await db
      .getRepository(HomeworkAnswerEntity)
      .find({ where: { learnerId: learner.id }, order: { sequence: 'ASC' } });
    events[0].answeredAt = new Date(+cutoff - 1000);
    events[1].answeredAt = new Date(+cutoff + 1000);
    await db.getRepository(HomeworkAnswerEntity).save(events);
    expect(
      (await workflow.report(teacher, assigned.id)).items.find(
        (s) => s.studentId === studentId,
      ),
    ).toMatchObject({
      state: 'in_progress',
      answered: 1,
      correct: 1,
      score: 50,
    });
  });
  it('keeps correct answers server-side, resumes attempts, scores once and freezes used questions', async () => {
    const dto = {
      classId,
      kind: 'quiz',
      content: {
        title: 'Quiz',
        duration: 10,
        questions: [{ prompt: '2+2?', options: ['3', '4'], answer: 1 }],
      },
    };
    const quiz = await service.saveRecord(teacher, dto);
    expect(
      (await service.snapshot(student)).records.find((r) => r.id === quiz.id)
        ?.content.questions?.[0],
    ).not.toHaveProperty('answer');
    const attempt = await service.startAttempt(student, quiz.id);
    expect((await service.startAttempt(student, quiz.id)).id).toBe(attempt.id);
    await service.answers(student, attempt.id, [1], false);
    const result = await service.answers(student, attempt.id, [1], true);
    expect(result.content.score).toBe(100);
    expect(
      (await service.answers(student, attempt.id, [0], true)).content.score,
    ).toBe(100);
    await expect(
      service.saveRecord(teacher, dto, quiz.id),
    ).rejects.toMatchObject({ status: 400 });
    await expect(
      service.answers(outsider, attempt.id, [1], true),
    ).rejects.toMatchObject({ status: 403 });
  });
  it('uses server expiry and previously saved answers after timeout', async () => {
    const quiz = await service.saveRecord(teacher, {
      classId,
      kind: 'exam',
      content: {
        title: 'Exam',
        duration: 1,
        questions: [{ prompt: 'A?', options: ['A', 'B'], answer: 0 }],
      },
    });
    const attempt = await service.startAttempt(student, quiz.id);
    await db.getRepository(PortalRecordEntity).update(attempt.id, {
      content: {
        ...attempt.content,
        expiresAt: '2020-01-01T00:00:00Z',
        answers: [1],
      },
    });
    expect(
      (await service.answers(student, attempt.id, [0], true)).content.score,
    ).toBe(0);
  });
  it('persists attendance statuses and keeps legacy presence records consistent', async () => {
    await service.attendance(teacher, scheduleId, {
      studentId,
      status: 'present',
    });
    expect(
      await db
        .getRepository(E.attendanceRecord)
        .countBy({ scheduleId, studentId }),
    ).toBe(1);
    await service.attendance(teacher, scheduleId, {
      studentId,
      status: 'absent',
    });
    expect(
      await db
        .getRepository(E.attendanceRecord)
        .countBy({ scheduleId, studentId }),
    ).toBe(0);
    expect(
      (await service.snapshot(student)).records.find(
        (r) => r.kind === 'attendance',
      )?.content.status,
    ).toBe('absent');
  });
  it('stores progress monotonically and hides teacher-only reports', async () => {
    const lesson = await service.saveRecord(teacher, {
      classId,
      kind: 'lesson',
      content: { title: 'Lesson', url: 'https://example.org/lesson' },
    });
    await service.progress(student, lesson.id, 100);
    expect(
      (await service.progress(student, lesson.id, 20)).content.percent,
    ).toBe(100);
    await service.saveRecord(teacher, {
      classId,
      kind: 'report',
      parentId: scheduleId,
      content: { title: 'Private report', body: 'Teacher notes' },
    });
    expect(
      (await service.snapshot(student)).records.some(
        (r) => r.kind === 'report',
      ),
    ).toBe(false);
  });
  it('rejects unpublished quiz access, foreign file references and unsafe resource URLs', async () => {
    const quiz = await service.saveRecord(teacher, {
      classId,
      kind: 'quiz',
      content: {
        title: 'Draft',
        published: false,
        duration: 10,
        questions: [{ prompt: 'Q', options: ['A', 'B'], answer: 0 }],
      },
    });
    expect(
      (await service.snapshot(student)).records.some((r) => r.id === quiz.id),
    ).toBe(false);
    await expect(service.startAttempt(student, quiz.id)).rejects.toMatchObject({
      status: 403,
    });
    await expect(
      service.ownFiles(student, [randomUUID()]),
    ).rejects.toMatchObject({ status: 403 });
    await expect(
      service.saveRecord(teacher, {
        classId,
        kind: 'material',
        content: { title: 'Bad', url: 'javascript:alert(1)' },
      }),
    ).rejects.toMatchObject({ status: 400 });
  });
});
