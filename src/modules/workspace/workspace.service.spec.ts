import { BranchTransactionService } from 'src/common/branch-scope/branch-transaction.service';
import { installPgMemHttpFunctions } from '../../../test/support/pg-mem-http';
import {
  HTTP_GLOBAL_PROVIDERS,
  configureHttpApplication,
} from 'src/common/http-pipeline';
import { randomUUID } from 'crypto';
import { DataType, newDb } from 'pg-mem';
import { DataSource } from 'typeorm';
import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import type { Server } from 'http';
import request from 'supertest';
import * as jwt from 'jsonwebtoken';
import { UserType } from 'src/common/enum/user-type.enum';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { CRM_ENTITIES, CRM_ENTITY_MAP as E } from '../entities';
import { UserStatus } from '../user-account/user-account.enum';
import { createResourceServices } from '../../../test/support/create-resource-services';
import { ScheduleOperationsService } from '../schedule/schedule-operations.service';
import { WorkspaceController } from './workspace.controller';
import { WorkspaceService } from './workspace.service';
import {
  HRM_EMPLOYEE_DRAFT_KIND,
  WorkspaceRecordEntity,
} from './workspace-record.entity';
import { metrics } from './workspace.metrics';
import { PortalRecordEntity } from '../portal/portal-record.entity';
import { StudentStatus } from 'src/common/enum/student-status.enum';
import { PaymentStatus } from '../payment/payment.enum';
import { FinanceTransactionStatus } from '../finance-transaction/finance-transaction.enum';

describe('CRM workspace API persistence and aggregation', () => {
  let db: DataSource,
    app: INestApplication<Server>,
    service: WorkspaceService,
    admin: JwtPayload;
  let branchId: string,
    teacherId: string,
    classId: string,
    studentId: string,
    studentUserId: string;
  const secret = 'workspace-test-secret',
    originalSecret = process.env.JWT_SECRET;
  const auth = (actor = admin) =>
    `Bearer ${jwt.sign({ ...actor, tokenVersion: 0 }, secret, { expiresIn: '5m' })}`;
  beforeAll(async () => {
    const memory = newDb({ autoCreateForeignKeyIndices: true });
    memory.public.registerFunction({
      name: 'current_database',
      implementation: () => 'workspace_test',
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
      implementation: (s: string) => s,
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
    const branch = await db
      .getRepository(E.branch)
      .save({ code: 'API', name: 'Real Branch', status: 'active' });
    branchId = branch.id;
    const teacher = await db.getRepository(E.staff).save({
      code: 'GV',
      name: 'Real Teacher',
      type: 'TEACHER',
      status: 'active',
      branchId,
    });
    teacherId = teacher.id;
    const owner = await db.getRepository(E.staff).save({
      code: 'ADMIN',
      name: 'Admin',
      type: 'ADMIN',
      status: 'active',
      branchId,
    });
    const account = await db.getRepository(E.userAccount).save({
      staffId: owner.id,
      email: 'admin@api.test',
      status: UserStatus.ACTIVE,
      passwordHash: 'unused',
    });
    admin = { userId: account.id, userType: UserType.ADMIN };
    const course = await db
      .getRepository(E.course)
      .save({ code: 'COURSE', name: 'Real Course', status: 'active' });
    const classroom = await db.getRepository(E.class).save({
      courseId: course.id,
      code: 'CLASS',
      name: 'Real Class',
      status: 'active',
      maxSize: 20,
      startDate: '2026-10-01',
      endDate: '2026-12-31',
    });
    classId = classroom.id;
    const student = await db.getRepository(E.student).save({
      code: 'HV',
      name: 'Real Student',
      status: StudentStatus.ACTIVE,
      branchId,
    });
    studentId = student.id;
    const studentAccount = await db.getRepository(E.userAccount).save({
      studentId,
      email: 'student@api.test',
      status: UserStatus.ACTIVE,
      passwordHash: 'unused',
    });
    studentUserId = studentAccount.id;
    await db.getRepository(E.enrollment).save({
      studentId,
      classId,
      status: 'active',
      isCurrent: true,
      enrolledAt: '2026-10-01',
    });
    const transaction = await db.getRepository(E.financeTransaction).save({
      code: 'F1',
      studentId,
      classId,
      branchId,
      tuitionFee: 1000,
      payableAmount: 1000,
      paidAmount: 200,
      debtAmount: 800,
      status: FinanceTransactionStatus.PARTIAL,
      dueDate: '2026-11-01',
    });
    await db.getRepository(E.payment).save([
      {
        transactionId: transaction.id,
        amount: 200,
        method: 'cash',
        status: PaymentStatus.SUCCESSFUL,
        paidAt: '2026-10-30',
      },
      {
        transactionId: transaction.id,
        amount: 500,
        method: 'cash',
        status: PaymentStatus.CANCELLED,
        paidAt: '2026-10-30',
      },
    ]);
    process.env.JWT_SECRET = secret;
    const module = await Test.createTestingModule({
      controllers: [WorkspaceController],
      providers: [
        ...HTTP_GLOBAL_PROVIDERS,
        BranchTransactionService,
        WorkspaceService,
        {
          provide: ScheduleOperationsService,
          useValue: createResourceServices(db).schedules,
        },
        { provide: DataSource, useValue: db },
      ],
    }).compile();
    app = module.createNestApplication();
    configureHttpApplication(app);
    await app.init();
    service = module.get(WorkspaceService);
  });
  afterAll(async () => {
    await app?.close();
    if (db?.isInitialized) await db.destroy();
    if (originalSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalSecret;
  });
  it('requires authentication and limits aggregate records to admins', async () => {
    await request(app.getHttpServer()).get('/workspace/finance').expect(401);
    await request(app.getHttpServer())
      .get('/workspace/finance')
      .set(
        'Authorization',
        auth({ userId: studentUserId, userType: UserType.STUDENT }),
      )
      .expect(403);
    await request(app.getHttpServer())
      .get('/workspace/unknown')
      .set('Authorization', auth())
      .expect(404);
  });
  it('aggregates only actual successful payments and keeps empty datasets empty', async () => {
    const snapshot = await service.snapshot(admin, 'finance');
    expect(snapshot.statistics.revenue).toBe(200);
    expect(snapshot.statistics.debt).toBe(800);
    expect(snapshot.charts.monthlyRevenue).toEqual([
      { name: '2026-10', value: 200 },
    ]);
    expect(JSON.stringify(snapshot)).not.toContain('passwordHash');
    expect(metrics({}).charts.monthlyStudents).toEqual([]);
    for (const area of ['reports', 'marketing', 'parents', 'staff', 'schedule'])
      expect((await service.snapshot(admin, area)).generatedAt).toBeTruthy();
  });
  it('giữ hồ sơ nhân viên chờ trong luồng HRM', async () => {
    const repo = db.getRepository(WorkspaceRecordEntity);
    const draft = await repo.save({
      kind: HRM_EMPLOYEE_DRAFT_KIND,
      name: 'Hồ sơ chờ',
      scopeBranchId: branchId,
      content: { email: 'hrm-draft@example.test' },
    });
    const snapshot = await service.snapshot(admin, 'staff');
    expect(snapshot.records.some((record) => record.id === draft.id)).toBe(
      false,
    );
    await expect(service.removeRecord(admin, draft.id)).rejects.toMatchObject({
      status: 404,
    });
    expect(await repo.existsBy({ id: draft.id })).toBe(true);
  });
  it('validates and persists marketing records, reloads edits and audits removal', async () => {
    await request(app.getHttpServer())
      .post('/workspace/records')
      .set('Authorization', auth())
      .send({
        kind: 'campaign',
        name: 'Invalid',
        status: 'active',
        content: { cost: -1 },
      })
      .expect(400);
    const created = await service.saveRecord(admin, {
      kind: 'campaign',
      name: 'Campaign API',
      status: 'active',
      content: { cost: 100 },
    });
    await service.saveRecord(
      admin,
      {
        kind: 'campaign',
        name: 'Edited',
        status: 'completed',
        content: { cost: 200 },
      },
      created.id,
    );
    expect(
      (await service.snapshot(admin, 'marketing')).records.find(
        (r) => r.id === created.id,
      )?.name,
    ).toBe('Edited');
    await service.removeRecord(admin, created.id);
    expect(
      await db
        .getRepository(WorkspaceRecordEntity)
        .existsBy({ id: created.id }),
    ).toBe(false);
    expect(
      await db.getRepository(E.auditLog).countBy({ entityId: created.id }),
    ).toBe(3);
  });
  it('keeps linked marketing records and validates care and staff attendance references', async () => {
    const source = await service.saveRecord(admin, {
      kind: 'source',
      name: 'Linked source',
      status: 'active',
      content: { cost: 0 },
    });
    await db
      .getRepository(E.student)
      .update(studentId, { note: JSON.stringify({ sourceId: source.id }) });
    await expect(service.removeRecord(admin, source.id)).rejects.toThrow(
      'đang được gán',
    );
    const guardian = await db.getRepository(E.studentGuardian).save({
      studentId,
      name: 'Real Guardian',
      phone: '0900000000',
      relationship: 'Mẹ',
      isPrimary: true,
    });
    await service.saveRecord(admin, {
      kind: 'care',
      name: 'Called guardian',
      status: 'completed',
      content: { guardianId: guardian.id, studentId, note: 'Actual follow-up' },
    });
    await expect(
      service.saveRecord(admin, {
        kind: 'care',
        name: 'Invalid guardian',
        status: 'completed',
        content: { guardianId: guardian.id, studentId: randomUUID() },
      }),
    ).rejects.toThrow('không khớp');
    await service.saveRecord(admin, {
      kind: 'staff-attendance',
      name: 'Check in',
      status: 'completed',
      content: {
        staffId: teacherId,
        date: '2026-10-30',
        checkIn: '08:00',
        checkOut: '09:00',
        totalHours: 1,
      },
    });
    expect(
      (await service.snapshot(admin, 'staff')).records.some(
        (r) => r.kind === 'staff-attendance' && r.content.staffId === teacherId,
      ),
    ).toBe(true);
  });
  it('creates actual in-app recipients and prevents marking someone else notifications read', async () => {
    expect(
      (
        await service.notify(admin, {
          studentId,
          title: 'Actual reminder',
          content: 'Actual content',
        })
      ).recipientCount,
    ).toBe(1);
    const student: JwtPayload = {
      userId: studentUserId,
      userType: UserType.STUDENT,
    };
    const notification = (await service.notifications(student))[0];
    await request(app.getHttpServer())
      .patch(`/workspace/notifications/${notification.id}/read`)
      .set('Authorization', auth())
      .expect(404);
    await service.readNotifications(student, notification.id);
    expect((await service.notifications(student))[0].readAt).toBeTruthy();
    expect(await service.notifications(admin)).toEqual([]);
  });
  it('validates bulk schedule HTTP payload and persists recurring schedules', async () => {
    await request(app.getHttpServer())
      .post('/workspace/schedules')
      .set('Authorization', auth())
      .send({ schedules: [] })
      .expect(400);
    await request(app.getHttpServer())
      .post('/workspace/schedules')
      .set('Authorization', auth())
      .send({ schedules: [{ classId: 'fake' }] })
      .expect(400);
    const result = await service.createSchedules(admin, [
      {
        classId,
        teacherId,
        branchId,
        startAt: '2026-11-01T08:00:00Z',
        endAt: '2026-11-01T09:00:00Z',
        status: 'upcoming',
      },
    ]);
    expect(result).toHaveLength(1);
    expect(await db.getRepository(E.schedule).countBy({ classId })).toBe(1);
  });
  it('keeps presence and portal attendance synchronized after reload', async () => {
    const schedule = await db
      .getRepository(E.schedule)
      .findOneByOrFail({ classId });
    await service.attendance(admin, schedule.id, {
      studentId,
      status: 'present',
    });
    expect(
      await db
        .getRepository(E.attendanceRecord)
        .countBy({ scheduleId: schedule.id, studentId }),
    ).toBe(1);
    await service.attendance(admin, schedule.id, {
      studentId,
      status: 'excused',
    });
    expect(
      await db
        .getRepository(E.attendanceRecord)
        .countBy({ scheduleId: schedule.id, studentId }),
    ).toBe(0);
    expect(
      (
        await db.getRepository(PortalRecordEntity).findOneByOrFail({
          kind: 'attendance',
          parentId: schedule.id,
          ownerId: studentId,
        })
      ).content.status,
    ).toBe('excused');
  });
});
