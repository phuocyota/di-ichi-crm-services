import { BranchTransactionService } from 'src/common/branch-scope/branch-transaction.service';
// pg-mem không chạy được hàm SQL tra cứu chéo chi nhánh (migration AddStaffIdentityOwnerLookup).
jest.mock('./staff-identity-owner', () => ({
  ...jest.requireActual<typeof import('./staff-identity-owner')>(
    './staff-identity-owner',
  ),
  findStaffIdentityOwners: jest.fn().mockResolvedValue([]),
}));
import { installPgMemHttpFunctions } from '../../../test/support/pg-mem-http';
import {
  HTTP_GLOBAL_PROVIDERS,
  configureHttpApplication,
} from 'src/common/http-pipeline';
import type { Server } from 'http';
import { randomUUID } from 'crypto';
import { DataType, newDb } from 'pg-mem';
import { DataSource } from 'typeorm';
import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as jwt from 'jsonwebtoken';
import { CRM_ENTITIES, CRM_ENTITY_MAP as E } from '../entities';
import { PermissionSeedService } from 'src/modules/permission/permission-seed.service';
import { UserType } from 'src/common/enum/user-type.enum';
import { StudentStatus } from 'src/common/enum/student-status.enum';
import { ScheduleStatus } from '../schedule/schedule.enum';
import { UserStatus } from '../user-account/user-account.enum';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { WorkShiftsController } from './work-shifts.controller';
import { WorkShiftsSelfController } from './work-shifts-self.controller';
import { WorkShiftsService } from './work-shifts.service';
import { WorkRosterService } from './work-roster.service';
import { CrmService } from 'src/crm/crm.service';
import { CRM_RESOURCES } from '../resource-definitions';
import { StaffService } from '../staff/staff.service';
import { StaffResourcePolicy } from '../staff/staff-resource.policy';
import { compare } from 'bcryptjs';
import { DepartmentController } from '../department/department.controller';
import { DepartmentService } from '../department/department.service';
import { AccountProvisioningService } from '../user-account/account-provisioning.service';
import { AuthController } from '../auth/auth.controller';
import { AuthService } from '../auth/auth.service';
import { LocalFileStorageService } from 'src/common/services/local-file-storage.service';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** Ảnh JPEG tối thiểu (đúng magic bytes) dùng cho check-in trong test. */
const JPEG = Buffer.from('ffd8ffe000104a46494600010100000100010000ffd9', 'hex');
const binary = (
  res: NodeJS.ReadableStream,
  done: (error: Error | null, body: Buffer) => void,
) => {
  const chunks: Buffer[] = [];
  res.on('data', (chunk: Buffer) => chunks.push(chunk));
  res.on('end', () => done(null, Buffer.concat(chunks)));
};

type Body<T> = { body: { data: T } };
type SelfView = {
  date: string;
  serverTime: string;
  assignments: {
    id: string;
    start: string;
    canCheckIn: boolean;
    canCheckOut: boolean;
    attendance: {
      checkIn: string | null;
      checkOut: string | null;
      source: string;
      checkInPhotoId: string | null;
    } | null;
  }[];
};
type AdminSnapshot = {
  revision: number;
  shifts: { id: string; name: string; start: string; end: string }[];
  roster: {
    assignments: Record<string, unknown>[];
    attendance: Record<string, unknown>[];
    preferences: Record<string, unknown>[];
  };
};

describe('Nhân viên tự chấm công ca làm (HTTP + database)', () => {
  let db: DataSource, app: INestApplication<Server>, service: WorkShiftsService;
  let branchId: string,
    admin: JwtPayload,
    employee: JwtPayload,
    noPermission: JwtPayload,
    viewer: JwtPayload,
    otherBranchScheduler: JwtPayload,
    superHrm: JwtPayload,
    hrmOnly: JwtPayload,
    noRoleAccount: JwtPayload,
    branchHrm: JwtPayload,
    otherBranchId: string,
    employeeStaffId: string,
    otherStaffId: string;
  let now = Date.parse('2026-11-23T07:10:00+07:00');
  const secret = 'work-shifts-self-test-secret';
  const originalSecret = process.env.JWT_SECRET;
  const originalPhotoDir = process.env.WORK_SHIFT_PHOTO_DIR;
  let photoDir: string;
  const at = (iso: string) => {
    now = Date.parse(iso);
  };
  const token = (actor: JwtPayload) =>
    `Bearer ${jwt.sign({ ...actor, tokenVersion: 0 }, secret, { expiresIn: '5m' })}`;
  const http = () => request(app.getHttpServer());
  const today = () =>
    http().get('/work-shifts/me/today').set('Authorization', token(employee));
  // Check-in/check-out luôn kèm ảnh hợp lệ; các test về ảnh gọi trực tiếp không qua helper.
  // `reason`: lý do check-in muộn hoặc check-out sớm (multipart).
  const self = (
    id: string,
    mode: 'check-in' | 'check-out',
    actor = employee,
    reason?: string,
  ) => {
    const req = http()
      .post(`/work-shifts/me/assignments/${id}/${mode}`)
      .set('Authorization', token(actor));
    const upload = req.attach('photo', JPEG, `${mode}.jpg`);
    return reason === undefined ? upload : upload.field('reason', reason);
  };
  const adminSnapshot = async () =>
    (
      (await http()
        .get(`/work-shifts/branches/${branchId}`)
        .set('Authorization', token(admin))
        .expect(200)) as Body<AdminSnapshot>
    ).body.data;
  const adminPut = (snapshot: AdminSnapshot, attendance: unknown[]) =>
    http()
      .put(`/work-shifts/branches/${branchId}`)
      .set('Authorization', token(admin))
      .send({
        revision: snapshot.revision,
        shifts: snapshot.shifts,
        roster: {
          assignments: snapshot.roster.assignments,
          attendance,
          preferences: snapshot.roster.preferences,
        },
      });
  let morning: string, evening: string, tomorrow: string, others: string;

  beforeAll(async () => {
    jest.spyOn(Date, 'now').mockImplementation(() => now);
    photoDir = await mkdtemp(join(tmpdir(), 'work-shift-photos-'));
    process.env.WORK_SHIFT_PHOTO_DIR = photoDir;
    const memory = newDb({ autoCreateForeignKeyIndices: true });
    memory.public.registerFunction({
      name: 'current_database',
      implementation: () => 'work_shifts_self_test',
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
    await new PermissionSeedService(db).onApplicationBootstrap();
    branchId = (
      await db
        .getRepository(E.branch)
        .save({ code: 'WS', name: 'Work Shift Branch', status: 'active' })
    ).id;
    const person = async (code: string, type: string) => {
      const staff = await db.getRepository(E.staff).save({
        code,
        branchId,
        name: code,
        type,
        status: 'active',
      });
      const account = await db.getRepository(E.userAccount).save({
        staffId: staff.id,
        email: `${code.toLowerCase()}@example.test`,
        status: UserStatus.ACTIVE,
        passwordHash: 'not-used-for-login',
      });
      return { staffId: staff.id, userId: account.id };
    };
    // `admin` trong test này là quản trị viên được gán thêm vai trò hr_scheduler (người phân lịch).
    const owner = await person('OWNER', 'ADMIN');
    admin = { userId: owner.userId, userType: UserType.ADMIN, branchId };
    const plainAdmin = await person('VIEWER', 'ADMIN');
    viewer = { userId: plainAdmin.userId, userType: UserType.ADMIN, branchId };
    const worker = await person('WORKER', 'KINH_DOANH');
    employeeStaffId = worker.staffId;
    employee = {
      userId: worker.userId,
      userType: UserType.KINH_DOANH,
      branchId,
    };
    const other = await person('OTHER', 'KINH_DOANH');
    otherStaffId = other.staffId;
    noPermission = {
      userId: other.userId,
      userType: UserType.KINH_DOANH,
      branchId,
    };
    const permission = await db
      .getRepository(E.permission)
      .findOneByOrFail({ code: 'workShift.checkIn' });
    const role = await db
      .getRepository(E.role)
      .save({ code: 'checkin_staff', name: 'Nhân viên chấm công' });
    await db
      .getRepository(E.rolePermission)
      .save({ roleId: role.id, permissionId: permission.id });
    await db
      .getRepository(E.userRole)
      .save({ userId: worker.userId, roleId: role.id });
    const scheduler = await db
      .getRepository(E.role)
      .findOneByOrFail({ code: 'hr_scheduler' });
    await db
      .getRepository(E.userRole)
      .save({ userId: owner.userId, roleId: scheduler.id });
    const careDesk = await db
      .getRepository(E.position)
      .save({ code: 'CSKH', name: 'Chăm sóc khách hàng', status: 'active' });
    await db
      .getRepository(E.staff)
      .update(other.staffId, { positionId: careDesk.id });
    otherBranchId = (
      await db
        .getRepository(E.branch)
        .save({ code: 'WS2', name: 'Other Branch', status: 'active' })
    ).id;
    const outsider = await db.getRepository(E.staff).save({
      code: 'OUTSIDER',
      branchId: otherBranchId,
      name: 'OUTSIDER',
      type: 'KINH_DOANH',
      status: 'active',
    });
    const outsiderAccount = await db.getRepository(E.userAccount).save({
      staffId: outsider.id,
      email: 'outsider@example.test',
      status: UserStatus.ACTIVE,
      passwordHash: 'not-used-for-login',
    });
    await db
      .getRepository(E.userRole)
      .save({ userId: outsiderAccount.id, roleId: scheduler.id });
    otherBranchScheduler = {
      userId: outsiderAccount.id,
      userType: UserType.KINH_DOANH,
      branchId: otherBranchId,
    };
    // super_hrm thuộc cơ sở khác nhưng được phân lịch mọi cơ sở.
    const hrmStaff = await db.getRepository(E.staff).save({
      code: 'SUPERHRM',
      branchId: otherBranchId,
      name: 'SUPERHRM',
      type: 'KINH_DOANH',
      status: 'active',
    });
    const hrmAccount = await db.getRepository(E.userAccount).save({
      staffId: hrmStaff.id,
      email: 'super-hrm@example.test',
      status: UserStatus.ACTIVE,
      passwordHash: 'not-used-for-login',
    });
    const superHrmRole = await db
      .getRepository(E.role)
      .findOneByOrFail({ code: 'super_hrm' });
    await db
      .getRepository(E.userRole)
      .save({ userId: hrmAccount.id, roleId: superHrmRole.id });
    superHrm = {
      userId: hrmAccount.id,
      userType: UserType.KINH_DOANH,
      branchId: otherBranchId,
    };
    // Tài khoản SUPER_HRM chỉ có `user`: không nhân sự, không chi nhánh.
    const hrmOnlyAccount = await db.getRepository(E.userAccount).save({
      email: 'hrm-only@example.test',
      status: UserStatus.ACTIVE,
      passwordHash: 'not-used-for-login',
    });
    await db
      .getRepository(E.userRole)
      .save({ userId: hrmOnlyAccount.id, roleId: superHrmRole.id });
    hrmOnly = { userId: hrmOnlyAccount.id, userType: UserType.SUPER_HRM };
    const noRole = await db.getRepository(E.userAccount).save({
      email: 'no-role@example.test',
      status: UserStatus.ACTIVE,
      passwordHash: 'not-used-for-login',
    });
    noRoleAccount = { userId: noRole.id, userType: UserType.SUPER_HRM };
    // Nhân sự HRM của cơ sở chính: loại `HRM`, vai trò hr_scheduler.
    const branchHrmStaff = await db.getRepository(E.staff).save({
      code: 'BRANCH-HRM',
      branchId,
      name: 'BRANCH-HRM',
      type: 'HRM',
      status: 'active',
    });
    const branchHrmAccount = await db.getRepository(E.userAccount).save({
      staffId: branchHrmStaff.id,
      email: 'branch-hrm@example.test',
      status: UserStatus.ACTIVE,
      passwordHash: 'not-used-for-login',
    });
    await db
      .getRepository(E.userRole)
      .save({ userId: branchHrmAccount.id, roleId: scheduler.id });
    branchHrm = {
      userId: branchHrmAccount.id,
      userType: UserType.HRM,
      branchId,
    };
    process.env.JWT_SECRET = secret;
    const module = await Test.createTestingModule({
      controllers: [
        WorkShiftsController,
        WorkShiftsSelfController,
        DepartmentController,
        AuthController,
      ],
      providers: [
        ...HTTP_GLOBAL_PROVIDERS,
        BranchTransactionService,
        WorkShiftsService,
        WorkRosterService,
        AccountProvisioningService,
        LocalFileStorageService,
        {
          provide: AuthService,
          useValue: new AuthService(
            db.getRepository(E.userAccount),
            db.getRepository(E.userRole),
          ),
        },
        {
          provide: StaffService,
          useFactory: () => {
            // Giống production: policy tự cấp tài khoản khi tạo hồ sơ TEACHER.
            const crm = new CrmService(db, CRM_RESOURCES, E);
            new StaffResourcePolicy(crm, new AccountProvisioningService());
            return new StaffService(db.getRepository(E.staff), crm, db);
          },
        },
        {
          provide: DepartmentService,
          useValue: new DepartmentService(
            db.getRepository(E.department),
            new CrmService(db, CRM_RESOURCES, E),
          ),
        },
        { provide: DataSource, useValue: db },
      ],
    }).compile();
    app = module.createNestApplication();
    configureHttpApplication(app);
    await app.init();
    service = module.get(WorkShiftsService);
    const created = await service.assignEmployees(admin, branchId, {
      revision: 0,
      assignments: [
        {
          personId: employeeStaffId,
          date: '2026-11-23',
          shiftId: `${branchId}-morning`,
          employeeType: 'sale',
        },
        {
          personId: employeeStaffId,
          date: '2026-11-23',
          shiftId: `${branchId}-evening`,
          employeeType: 'sale',
        },
        {
          personId: employeeStaffId,
          date: '2026-11-24',
          shiftId: `${branchId}-morning`,
          employeeType: 'sale',
        },
        {
          personId: otherStaffId,
          date: '2026-11-23',
          shiftId: `${branchId}-morning`,
          employeeType: 'cskh',
        },
      ],
    });
    const find = (personId: string, date: string, start: string) =>
      created.roster.assignments.find(
        (a) => a.personId === personId && a.date === date && a.start === start,
      )!.id;
    morning = find(employeeStaffId, '2026-11-23', '07:30');
    evening = find(employeeStaffId, '2026-11-23', '13:30');
    tomorrow = find(employeeStaffId, '2026-11-24', '07:30');
    others = find(otherStaffId, '2026-11-23', '07:30');
  });
  afterAll(async () => {
    jest.restoreAllMocks();
    await app?.close();
    if (db?.isInitialized) await db.destroy();
    if (originalSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalSecret;
    if (originalPhotoDir === undefined) delete process.env.WORK_SHIFT_PHOTO_DIR;
    else process.env.WORK_SHIFT_PHOTO_DIR = originalPhotoDir;
    if (photoDir) await rm(photoDir, { recursive: true, force: true });
  });

  it('chặn tài khoản chưa được cấp quyền workShift.checkIn', async () => {
    await http()
      .get('/work-shifts/me/today')
      .set('Authorization', token(noPermission))
      .expect(403);
    await self(others, 'check-in', noPermission).expect(403);
    await http().get('/work-shifts/me/today').expect(401);
  });

  it('chỉ trả ca hôm nay (giờ Việt Nam) của chính nhân viên', async () => {
    at('2026-11-23T06:59:00+07:00');
    const view = ((await today().expect(200)) as Body<SelfView>).body.data;
    expect(view.date).toBe('2026-11-23');
    expect(view.assignments.map((a) => a.id)).toEqual([morning, evening]);
    expect(view.assignments[0].canCheckIn).toBe(false); // Mở lúc 07:00.
    at('2026-11-23T07:00:00+07:00');
    const opened = ((await today().expect(200)) as Body<SelfView>).body.data;
    expect(opened.assignments[0]).toMatchObject({
      canCheckIn: true,
      canCheckOut: false,
      attendance: null,
    });
    expect(JSON.stringify(view)).not.toContain(otherStaffId);
  });

  it('trả lịch làm theo khoảng ngày chỉ gồm ca của chính nhân viên', async () => {
    at('2026-11-23T06:59:00+07:00');
    const schedule = (from: string, to: string, actor = employee) =>
      http()
        .get('/work-shifts/me/schedule')
        .query({ from, to })
        .set('Authorization', token(actor));
    type ScheduleView = SelfView & { today: string; from: string; to: string };
    const week = (
      (await schedule('2026-11-23', '2026-11-29').expect(
        200,
      )) as Body<ScheduleView>
    ).body.data;
    expect(week).toMatchObject({
      today: '2026-11-23',
      from: '2026-11-23',
      to: '2026-11-29',
    });
    expect(week.assignments.map((a) => a.id)).toEqual([
      morning,
      evening,
      tomorrow,
    ]);
    expect(JSON.stringify(week)).not.toContain(otherStaffId);
    const nextDay = (
      (await schedule('2026-11-24', '2026-11-24').expect(
        200,
      )) as Body<ScheduleView>
    ).body.data;
    expect(nextDay.assignments.map((a) => a.id)).toEqual([tomorrow]);
    expect(nextDay.assignments[0].canCheckIn).toBe(false); // Chỉ chấm công ca hôm nay.
    await schedule('2026-11-29', '2026-11-23').expect(400);
    await schedule('2026-11-01', '2027-01-15').expect(400);
    await schedule('23/11/2026', '2026-11-29').expect(400);
    await schedule('2026-11-23', '2026-11-29', noPermission).expect(403);
  });

  it('kiểm tra cửa sổ giờ, quyền sở hữu và ngày của ca trước khi ghi', async () => {
    at('2026-11-23T06:59:00+07:00');
    await self(morning, 'check-in').expect(400); // Sớm hơn 30 phút trước 07:30.
    await self(others, 'check-in').expect(404);
    await self(tomorrow, 'check-in').expect(400);
    await self(randomUUID(), 'check-in').expect(404);
    await self(evening, 'check-out').expect(400); // Chưa check-in.
    at('2026-11-23T20:01:00+07:00');
    await self(evening, 'check-in').expect(400); // Quá giờ kết thúc ca.
    const snapshot = await adminSnapshot();
    expect(snapshot.roster.attendance).toEqual([]);
  });

  it('check-in/check-out bằng giờ server và chặn thao tác lặp', async () => {
    at('2026-11-23T07:10:00+07:00');
    const checkedIn = (
      (await self(morning, 'check-in').expect(201)) as Body<SelfView>
    ).body.data;
    expect(checkedIn.assignments[0].attendance).toEqual({
      checkIn: new Date(now).toISOString(),
      checkOut: null,
      source: 'self',
      checkInPhotoId: expect.stringMatching(/^[0-9a-f-]{36}$/) as unknown,
    });
    expect(checkedIn.assignments[0].canCheckOut).toBe(true);
    await self(morning, 'check-in').expect(409);
    at('2026-11-23T13:31:00+07:00');
    const checkedOut = (
      (await self(morning, 'check-out').expect(201)) as Body<SelfView>
    ).body.data;
    expect(checkedOut.assignments[0].attendance?.checkOut).toBe(
      new Date(now).toISOString(),
    );
    await self(morning, 'check-out').expect(409);
    const audit = await db
      .getRepository(E.auditLog)
      .findBy({ entityType: 'work-shifts', actorUserId: employee.userId });
    expect(audit.map((a) => a.action).sort()).toEqual([
      'self-check-in',
      'self-check-out',
    ]);
  });

  it('admin giữ nguyên được bản ghi self, không được giả mạo/sửa, nhưng được thay bằng bản ghi admin', async () => {
    at('2026-11-23T14:00:00+07:00');
    await self(evening, 'check-in').expect(400); // Muộn 30 phút mà chưa có lý do.
    await self(evening, 'check-in', employee, 'Kẹt xe').expect(201);
    let snapshot = await adminSnapshot();
    const selfRecords = snapshot.roster.attendance;
    expect(selfRecords).toHaveLength(2);
    await adminPut(snapshot, selfRecords).expect(200);
    snapshot = await adminSnapshot();
    const morningRecord = selfRecords.find((r) => r.assignmentId === morning)!;
    const eveningRecord = selfRecords.find((r) => r.assignmentId === evening)!;
    // Sửa giờ bản ghi self.
    await adminPut(snapshot, [
      { ...morningRecord, checkIn: '2026-11-23T07:00:00+07:00' },
      eveningRecord,
    ]).expect(400);
    // Tạo bản ghi self giả cho người khác.
    await adminPut(snapshot, [
      ...selfRecords,
      {
        assignmentId: others,
        checkIn: '2026-11-23T07:35:00+07:00',
        checkOut: null,
        source: 'self',
        note: '',
      },
    ]).expect(400);
    // Thay bản ghi self bằng bản ghi admin có ghi chú.
    await adminPut(snapshot, [
      {
        assignmentId: evening,
        checkIn: '2026-11-23T13:30:00+07:00',
        checkOut: null,
        source: 'admin',
        note: 'Điều chỉnh theo camera',
      },
      morningRecord,
    ]).expect(200);
    await self(evening, 'check-out').expect(409);
  });

  it('ảnh check-in: bắt buộc, đúng định dạng, không để lại tệp khi lỗi, chỉ người có quyền xem', async () => {
    const files = async () => (await readdir(photoDir)).length;
    const storedFiles = await files();
    const storedRows = await db.getRepository(E.fileObject).count();
    const checkIn = (id: string) =>
      http()
        .post(`/work-shifts/me/assignments/${id}/check-in`)
        .set('Authorization', token(employee));
    at('2026-11-23T07:10:00+07:00');
    await checkIn(morning).expect(400); // Thiếu ảnh.
    await checkIn(morning)
      .attach('photo', Buffer.from('<html>x</html>'), 'fake.jpg')
      .expect(400); // Đặt tên .jpg nhưng không phải ảnh.
    await self(morning, 'check-in').expect(409); // Ảnh hợp lệ nhưng ca đã check-in.
    await self(others, 'check-in').expect(404); // Ca của người khác.
    expect(await files()).toBe(storedFiles);
    expect(await db.getRepository(E.fileObject).count()).toBe(storedRows);

    let snapshot = await adminSnapshot();
    const morningRecord = snapshot.roster.attendance.find(
      (r) => r.assignmentId === morning,
    )!;
    const eveningRecord = snapshot.roster.attendance.find(
      (r) => r.assignmentId === evening,
    )!;
    const photoId = morningRecord.checkInPhotoId as string;
    expect(
      await db.getRepository(E.fileObject).findOneByOrFail({ id: photoId }),
    ).toMatchObject({
      mimeType: 'image/jpeg',
      uploadedBy: employee.userId,
      storageKey: expect.stringMatching(/^work-shift\//) as unknown,
    });

    const own = await http()
      .get(`/work-shifts/me/attendance-photos/${photoId}`)
      .set('Authorization', token(employee))
      .buffer(true)
      .parse(binary)
      .expect(200);
    expect(own.headers['content-type']).toBe('image/jpeg');
    expect(own.headers['cache-control']).toBe('private, max-age=300');
    expect(Buffer.compare(own.body as Buffer, JPEG)).toBe(0);
    await http()
      .get(`/work-shifts/me/attendance-photos/${randomUUID()}`)
      .set('Authorization', token(employee))
      .expect(404);
    await http()
      .get(`/work-shifts/me/attendance-photos/${photoId}`)
      .set('Authorization', token(noPermission))
      .expect(403);

    const branchPhoto = (actor: JwtPayload, id = photoId, branch = branchId) =>
      http()
        .get(`/work-shifts/branches/${branch}/attendance-photos/${id}`)
        .set('Authorization', token(actor));
    await branchPhoto(admin).buffer(true).parse(binary).expect(200);
    await branchPhoto(viewer).buffer(true).parse(binary).expect(200);
    await branchPhoto(otherBranchScheduler).expect(403);
    await branchPhoto(admin, randomUUID()).expect(404);

    // Admin không được gắn ảnh khác, cũng không được bỏ ảnh của bản ghi self.
    await adminPut(snapshot, [
      morningRecord,
      { ...eveningRecord, checkInPhotoId: photoId },
    ]).expect(400);
    await adminPut(snapshot, [
      { ...morningRecord, checkInPhotoId: null },
      eveningRecord,
    ]).expect(400);
    // Đổi bản ghi self sang admin vẫn giữ ảnh cũ (sau giờ check-out để không ở tương lai).
    at('2026-11-23T14:00:00+07:00');
    await adminPut(snapshot, [
      {
        ...morningRecord,
        source: 'admin',
        note: 'Điều chỉnh giờ check-out',
      },
      eveningRecord,
    ]).expect(200);
    snapshot = await adminSnapshot();
    expect(
      snapshot.roster.attendance.find((r) => r.assignmentId === morning),
    ).toMatchObject({ source: 'admin', checkInPhotoId: photoId });
    await branchPhoto(admin).buffer(true).parse(binary).expect(200);
  });

  it('xóa lịch cũng xóa bản ghi tự chấm công gắn với lịch đó', async () => {
    const snapshot = await adminSnapshot();
    await http()
      .delete(`/work-shifts/branches/${branchId}/assignments/${morning}`)
      .query({ revision: snapshot.revision })
      .set('Authorization', token(admin))
      .expect(200);
    const after = await adminSnapshot();
    expect(after.roster.attendance.map((r) => r.assignmentId)).toEqual([
      evening,
    ]);
  });

  it('quản trị viên không có vai trò phân lịch chỉ được xem, mọi API ghi trả 403', async () => {
    const view = (
      (await http()
        .get(`/work-shifts/branches/${branchId}`)
        .set('Authorization', token(viewer))
        .expect(200)) as Body<AdminSnapshot & { canAssign: boolean }>
    ).body.data;
    expect(view.canAssign).toBe(false);
    const base = `/work-shifts/branches/${branchId}`;
    const writes = [
      () =>
        http().put(base).send({
          revision: view.revision,
          shifts: view.shifts,
        }),
      () =>
        http()
          .post(`${base}/employee-assignments`)
          .send({
            revision: view.revision,
            assignments: [
              {
                personId: otherStaffId,
                date: '2026-11-25',
                shiftId: `${branchId}-morning`,
                employeeType: 'cskh',
              },
            ],
          }),
      () =>
        http()
          .post(`${base}/assignments/${others}/swap-shift`)
          .send({ revision: view.revision, shiftId: `${branchId}-evening` }),
      () =>
        http()
          .delete(`${base}/assignments/${others}`)
          .query({ revision: view.revision }),
      () =>
        http().post(`${base}/day-offs`).send({
          revision: view.revision,
          personId: otherStaffId,
          date: '2026-11-26',
        }),
    ];
    for (const write of writes)
      await write().set('Authorization', token(viewer)).expect(403);
    expect((await adminSnapshot()).revision).toBe(view.revision);
  });

  it('người có vai trò hr_scheduler thấy canAssign; khác cơ sở hoặc không quyền bị chặn', async () => {
    expect(
      (
        (await http()
          .get(`/work-shifts/branches/${branchId}`)
          .set('Authorization', token(admin))
          .expect(200)) as Body<{ canAssign: boolean }>
      ).body.data.canAssign,
    ).toBe(true);
    await http()
      .get(`/work-shifts/branches/${branchId}`)
      .set('Authorization', token(noPermission))
      .expect(403);
    await http()
      .get(`/work-shifts/branches/${branchId}`)
      .set('Authorization', token(otherBranchScheduler))
      .expect(403);
    await http()
      .post(`/work-shifts/branches/${branchId}/employee-assignments`)
      .set('Authorization', token(otherBranchScheduler))
      .send({
        revision: 0,
        assignments: [
          {
            personId: otherStaffId,
            date: '2026-11-25',
            shiftId: `${branchId}-morning`,
            employeeType: 'cskh',
          },
        ],
      })
      .expect(403);
  });

  it('super_hrm xem và phân lịch được cơ sở khác cơ sở của tài khoản', async () => {
    const list = (
      (await http()
        .get('/work-shifts/branches')
        .set('Authorization', token(superHrm))
        .expect(200)) as Body<{
        allBranches: boolean;
        branches: { id: string }[];
      }>
    ).body.data;
    expect(list.allBranches).toBe(true);
    expect(list.branches.map((b) => b.id).sort()).toEqual(
      [branchId, otherBranchId].sort(),
    );
    const own = (
      (await http()
        .get('/work-shifts/branches')
        .set('Authorization', token(otherBranchScheduler))
        .expect(200)) as Body<{
        allBranches: boolean;
        branches: { id: string }[];
      }>
    ).body.data;
    expect(own.allBranches).toBe(false);
    expect(own.branches.map((b) => b.id)).toEqual([otherBranchId]);

    const snapshot = (
      (await http()
        .get(`/work-shifts/branches/${branchId}`)
        .set('Authorization', token(superHrm))
        .expect(200)) as Body<AdminSnapshot & { canAssign: boolean }>
    ).body.data;
    expect(snapshot.canAssign).toBe(true);
    await http()
      .get(`/work-shifts/branches/${branchId}/employees`)
      .set('Authorization', token(superHrm))
      .expect(200);
    const next = (
      (await http()
        .post(`/work-shifts/branches/${branchId}/employee-assignments`)
        .set('Authorization', token(superHrm))
        .send({
          revision: snapshot.revision,
          assignments: [
            {
              personId: otherStaffId,
              date: '2026-11-26',
              shiftId: `${branchId}-evening`,
              employeeType: 'cskh',
            },
          ],
        })
        .expect(201)) as Body<AdminSnapshot>
    ).body.data;
    expect(next.revision).toBe(snapshot.revision + 1);
    expect(
      next.roster.assignments.some(
        (a) => a.personId === otherStaffId && a.date === '2026-11-26',
      ),
    ).toBe(true);
    const audit = await db.getRepository(E.auditLog).findOneOrFail({
      where: { entityType: 'work-shifts', createdBy: superHrm.userId },
    });
    expect(audit.scopeBranchId).toBe(branchId);
    expect(audit.actorUserId).toBeNull();
  });

  it('giới hạn danh sách HRM theo quyền, chi nhánh và loại hồ sơ', async () => {
    const teachers = db.getRepository(E.staff);
    const teacher = { name: 'Giáo viên QA', type: 'teacher', status: 'active' };
    const local = await teachers.save({ ...teacher, code: 'DIR-T1', branchId });
    await teachers.save({
      ...teacher,
      code: 'DIR-T2',
      branchId: otherBranchId,
    });
    await teachers.save({
      ...teacher,
      code: 'DIR-T3',
      branchId,
      deletedAt: new Date(),
    });
    const students = db.getRepository(E.student);
    const student = { name: 'Học viên QA', status: StudentStatus.ACTIVE };
    const first = await students.save({ ...student, code: 'DIR-S1', branchId });
    await students.save({
      ...student,
      code: 'DIR-S2',
      branchId,
      status: StudentStatus.RESERVED,
    });
    await students.save({
      ...student,
      code: 'DIR-S3',
      branchId: otherBranchId,
    });
    await students.save({
      ...student,
      code: 'DIR-S4',
      branchId,
      deletedAt: new Date(),
    });

    const url = (branch: string, kind: string) =>
      `/work-shifts/branches/${branch}/directory/${kind}`;
    const list = (branch: string, kind: string, actor: JwtPayload) =>
      http().get(url(branch, kind)).set('Authorization', token(actor));

    await http().get(url(branchId, 'students')).expect(401);
    await list(branchId, 'students', employee).expect(403);
    await list(branchId, 'teachers', otherBranchScheduler).expect(403);
    await list(branchId, 'employees', admin).expect(400);
    await list(branchId, 'students', admin).query({ size: 101 }).expect(400);

    const page = await list(branchId, 'students', admin)
      .query({ search: 'học viên', page: 1, size: 1 })
      .expect(200);
    expect(page.body.data).toEqual({
      page: 1,
      size: 1,
      total: 2,
      data: [
        {
          id: first.id,
          code: first.code,
          name: first.name,
          status: first.status,
        },
      ],
    });
    const next = await list(branchId, 'students', admin)
      .query({ search: 'dir-s', page: 2, size: 1 })
      .expect(200);
    expect(
      next.body.data.data.map((row: { code: string }) => row.code),
    ).toEqual(['DIR-S2']);

    const filtered = await list(branchId, 'students', admin)
      .query({ search: 'dir-s', status: 'RESERVED', size: 1 })
      .expect(200);
    expect(filtered.body.data.total).toBe(1);
    expect(filtered.body.data.data[0].code).toBe('DIR-S2');

    const own = await list(branchId, 'teachers', admin).expect(200);
    expect(own.headers['cache-control']).toBe('no-store');
    // `admin` có vai trò hr_scheduler (quản lý giáo viên) nên nhận thêm các trường của form sửa.
    expect(own.body.data.canManage).toBe(true);
    expect(own.body.data.data).toEqual([
      {
        id: local.id,
        code: local.code,
        name: local.name,
        status: local.status,
        email: null,
        phone: null,
        specialtyId: null,
        specialty: null,
      },
    ]);
    const cross = await list(otherBranchId, 'teachers', hrmOnly).expect(200);
    expect(
      cross.body.data.data.map((row: { code: string }) => row.code),
    ).toEqual(['DIR-T2']);
  });

  it('SUPER_HRM không gắn nhân sự/chi nhánh xem và phân lịch mọi cơ sở', async () => {
    const list = (
      (await http()
        .get('/work-shifts/branches')
        .set('Authorization', token(hrmOnly))
        .expect(200)) as Body<{
        homeBranchId: string | null;
        allBranches: boolean;
        branches: { id: string }[];
      }>
    ).body.data;
    expect(list.homeBranchId).toBeNull();
    expect(list.allBranches).toBe(true);
    expect(list.branches.map((b) => b.id).sort()).toEqual(
      [branchId, otherBranchId].sort(),
    );
    for (const id of [branchId, otherBranchId])
      await http()
        .get(`/work-shifts/branches/${id}`)
        .set('Authorization', token(hrmOnly))
        .expect(200);
    const snapshot = (
      (await http()
        .get(`/work-shifts/branches/${branchId}`)
        .set('Authorization', token(hrmOnly))
        .expect(200)) as Body<AdminSnapshot & { canAssign: boolean }>
    ).body.data;
    expect(snapshot.canAssign).toBe(true);
    const next = (
      (await http()
        .post(`/work-shifts/branches/${branchId}/employee-assignments`)
        .set('Authorization', token(hrmOnly))
        .send({
          revision: snapshot.revision,
          assignments: [
            {
              personId: otherStaffId,
              date: '2026-11-27',
              shiftId: `${branchId}-evening`,
              employeeType: 'cskh',
            },
          ],
        })
        .expect(201)) as Body<AdminSnapshot>
    ).body.data;
    expect(next.revision).toBe(snapshot.revision + 1);
    const audit = await db.getRepository(E.auditLog).findOneOrFail({
      where: { entityType: 'work-shifts', createdBy: hrmOnly.userId },
    });
    expect(audit.scopeBranchId).toBe(branchId);
    expect(audit.actorUserId).toBeNull();
  });

  it('SUPER_HRM chỉ dùng được route phân lịch, không giả mạo được token', async () => {
    // Route không khai báo CrossBranchScope của super_hrm bị chặn, kể cả tự chấm công.
    await http()
      .get('/work-shifts/me/today')
      .set('Authorization', token(hrmOnly))
      .expect(403);
    // Token SUPER_HRM kèm chi nhánh hoặc của tài khoản không có vai trò super_hrm bị từ chối.
    await http()
      .get('/work-shifts/branches')
      .set('Authorization', token({ ...hrmOnly, branchId }))
      .expect(401);
    await http()
      .get('/work-shifts/branches')
      .set('Authorization', token(noRoleAccount))
      .expect(401);
    // Tài khoản có nhân sự không được nâng thành SUPER_HRM qua token.
    await http()
      .get('/work-shifts/branches')
      .set(
        'Authorization',
        token({ userId: superHrm.userId, userType: UserType.SUPER_HRM }),
      )
      .expect(401);
  });

  it('nhân sự HRM chỉ dùng route phân lịch trong chi nhánh của mình, không bị phân ca', async () => {
    const as = (req: request.Test) =>
      req.set('Authorization', token(branchHrm));
    expect(
      (
        (await as(http().get(`/work-shifts/branches/${branchId}`)).expect(
          200,
        )) as Body<{ canAssign: boolean }>
      ).body.data.canAssign,
    ).toBe(true);
    await as(http().get(`/work-shifts/branches/${otherBranchId}`)).expect(403);
    const branches = (await as(http().get('/work-shifts/branches')).expect(
      200,
    )) as Body<{ allBranches: boolean; branches: { id: string }[] }>;
    expect(branches.body.data.allBranches).toBe(false);
    expect(branches.body.data.branches.map(({ id }) => id)).toEqual([branchId]);
    const choices = (await as(
      http().get('/work-shifts/employee-branches'),
    ).expect(200)) as Body<{ id: string }[]>;
    expect(choices.body.data.map(({ id }) => id)).toEqual([branchId]);
    const department = await db
      .getRepository(E.department)
      .save({ name: 'HRM chi nhánh', code: 'WS-BHRM', status: 'active' });
    const input = {
      code: 'BHRM-NEW',
      name: 'Nhân viên do HRM chi nhánh tạo',
      departmentId: department.id,
      email: 'bhrm-new@example.test',
    };
    // Không tạo được nhân viên hay hồ sơ chờ ở chi nhánh khác.
    await as(http().post(`/work-shifts/branches/${otherBranchId}/employees`))
      .send(input)
      .expect(403);
    await as(
      http().post(`/work-shifts/branches/${otherBranchId}/employee-drafts`),
    )
      .send(input)
      .expect(403);
    expect(await db.getRepository(E.staff).existsBy({ code: 'BHRM-NEW' })).toBe(
      false,
    );
    await as(http().post(`/work-shifts/branches/${branchId}/employees`))
      .send(input)
      .expect(201);
    // Không chấm công, không dùng route ngoài HRM.
    await as(http().get('/work-shifts/me/today')).expect(403);
    // Không nằm trong danh sách nhân viên phân ca.
    const employees = (await as(
      http().get(`/work-shifts/branches/${branchId}/employees`),
    ).expect(200)) as Body<
      { id: string; name: string }[] | { items?: unknown }
    >;
    expect(JSON.stringify(employees.body.data)).not.toContain('BRANCH-HRM');
    // Dọn nhân viên vừa tạo: các test sau đếm danh sách nhân viên của cơ sở.
    const created = await db
      .getRepository(E.staff)
      .findOneByOrFail({ code: 'BHRM-NEW' });
    await db.getRepository(E.userAccount).delete({ staffId: created.id });
    await db.getRepository(E.staff).delete({ id: created.id });
  });

  it('nhân sự HRM: cho nghỉ việc nhân viên, CRUD giáo viên, lịch học chỉ xem', async () => {
    at('2026-11-25T08:00:00+07:00');
    const as = (req: request.Test, actor = branchHrm) =>
      req.set('Authorization', token(actor));
    const base = `/work-shifts/branches/${branchId}`;
    const otherBase = `/work-shifts/branches/${otherBranchId}`;

    // Nhân viên kinh doanh: cho nghỉ việc (khóa tài khoản), ẩn khỏi danh sách phân ca.
    const department = await db
      .getRepository(E.department)
      .save({ name: 'HRM nghỉ việc', code: 'WS-RETIRE', status: 'active' });
    const hired = (await as(http().post(`${base}/employees`))
      .send({
        code: 'RETIRE-1',
        name: 'Nhân viên nghỉ việc',
        departmentId: department.id,
        email: 'retire-1@example.test',
      })
      .expect(201)) as Body<{ id: string }>;
    const hiredId = hired.body.data.id;
    const list = (await as(http().get(`${base}/employees`)).expect(
      200,
    )) as Body<{
      canDeleteEmployee: boolean;
    }>;
    expect(list.body.data.canDeleteEmployee).toBe(true);
    await as(http().delete(`${otherBase}/employees/${hiredId}`)).expect(403);
    await as(http().delete(`${base}/employees/${hiredId}`), viewer).expect(403);
    await as(http().delete(`${base}/employees/${hiredId}`)).expect(200);
    expect(
      await db.getRepository(E.staff).findOneByOrFail({ id: hiredId }),
    ).toMatchObject({ status: 'inactive' });
    const retiredAccount = await db
      .getRepository(E.userAccount)
      .findOneByOrFail({ staffId: hiredId });
    expect(retiredAccount.lockedAt).toBeTruthy();
    const after = (await as(http().get(`${base}/employees`)).expect(
      200,
    )) as Body<{ employees: { id: string }[] }>;
    expect(after.body.data.employees.map(({ id }) => id)).not.toContain(
      hiredId,
    );
    await as(http().delete(`${base}/employees/${hiredId}`)).expect(404);

    // Giáo viên: thêm, sửa, cho nghỉ việc trong chi nhánh của mình.
    if (!(await db.getRepository(E.role).existsBy({ code: 'teacher' })))
      await db
        .getRepository(E.role)
        .save({ code: 'teacher', name: 'Giáo viên' });
    const specialty = await db
      .getRepository(E.specialty)
      .save({ code: 'IELTS', name: 'IELTS', status: 'active' });
    const specialties = (await as(http().get(`${base}/specialties`)).expect(
      200,
    )) as Body<{ id: string }[]>;
    expect(specialties.body.data.map(({ id }) => id)).toContain(specialty.id);
    const teacherInput = {
      code: 'HRM-GV1',
      name: 'Giáo viên HRM',
      email: 'hrm-gv1@example.test',
      phone: '0900000001',
      specialtyId: specialty.id,
    };
    await as(http().post(`${otherBase}/teachers`))
      .send(teacherInput)
      .expect(403);
    await as(http().post(`${base}/teachers`), viewer)
      .send(teacherInput)
      .expect(403);
    const createdTeacher = (await as(http().post(`${base}/teachers`))
      .send(teacherInput)
      .expect(201)) as Body<{
      id: string;
      credentials: { email: string; password: string };
    }>;
    const teacherId = createdTeacher.body.data.id;
    expect(createdTeacher.body.data.credentials.email).toBe(
      'hrm-gv1@example.test',
    );
    expect(
      await db.getRepository(E.staff).findOneByOrFail({ id: teacherId }),
    ).toMatchObject({
      branchId,
      type: UserType.TEACHER,
      specialtyId: specialty.id,
      status: 'active',
    });
    const teacherAccount = await db
      .getRepository(E.userAccount)
      .findOneByOrFail({ staffId: teacherId });
    // Chỉ một tài khoản, mật khẩu là mật khẩu tạm trả về (không phải mật khẩu mặc định của policy).
    expect(
      await db.getRepository(E.userAccount).countBy({ staffId: teacherId }),
    ).toBe(1);
    const storedHash = (await db
      .getRepository(E.userAccount)
      .createQueryBuilder('account')
      .addSelect('account.passwordHash')
      .where('account.id = :id', { id: teacherAccount.id })
      .getOneOrFail()) as { passwordHash: string };
    expect(
      await compare(
        createdTeacher.body.data.credentials.password,
        storedHash.passwordHash,
      ),
    ).toBe(true);
    const teacherRoles = await db.getRepository(E.userRole).find({
      where: { userId: teacherAccount.id },
      relations: { role: true },
    });
    expect(teacherRoles.map(({ role }) => role.code)).toEqual(['teacher']);
    const directory = (await as(
      http().get(`${base}/directory/teachers`).query({ search: 'HRM-GV1' }),
    ).expect(200)) as Body<{
      canManage: boolean;
      canReadClassSchedules: boolean;
      data: { id: string; email: string; specialty: { name: string } }[];
    }>;
    expect(directory.body.data).toMatchObject({
      canManage: true,
      canReadClassSchedules: true,
    });
    expect(directory.body.data.data[0]).toMatchObject({
      id: teacherId,
      email: 'hrm-gv1@example.test',
      specialty: { name: 'IELTS' },
    });
    // Chuyên môn không tồn tại bị từ chối; `null` thì bỏ chuyên môn.
    await as(http().patch(`${base}/teachers/${teacherId}`))
      .send({ ...teacherInput, specialtyId: randomUUID() })
      .expect(400);
    await as(http().patch(`${base}/teachers/${teacherId}`))
      .send({ ...teacherInput, specialtyId: null })
      .expect(200);
    expect(
      await db.getRepository(E.staff).findOneByOrFail({ id: teacherId }),
    ).toMatchObject({ specialtyId: null });
    await as(http().patch(`${base}/teachers/${teacherId}`))
      .send({
        code: 'HRM-GV1',
        name: 'Giáo viên HRM (sửa)',
        email: 'hrm-gv1-new@example.test',
      })
      .expect(200);
    expect(
      await db.getRepository(E.userAccount).findOneByOrFail({
        id: teacherAccount.id,
      }),
    ).toMatchObject({ email: 'hrm-gv1-new@example.test' });
    // Không sửa được nhân viên kinh doanh qua route giáo viên.
    await as(http().patch(`${base}/teachers/${otherStaffId}`))
      .send({ code: 'X', name: 'X' })
      .expect(404);

    // Lịch học: chỉ xem; giáo viên còn buổi dạy sắp tới thì không cho nghỉ việc.
    const course = await db
      .getRepository(E.course)
      .save({ code: 'HRM-C1', name: 'Khóa HRM', status: 'active' });
    const cls = await db.getRepository(E.class).save({
      code: 'HRM-CLS1',
      name: 'Lớp HRM',
      courseId: course.id,
      maxSize: 20,
      startDate: '2026-11-01',
      endDate: '2026-12-31',
      status: 'active',
    });
    const lesson = await db.getRepository(E.schedule).save({
      classId: cls.id,
      teacherId,
      branchId,
      startAt: new Date('2026-11-26T09:00:00+07:00'),
      endAt: new Date('2026-11-26T10:30:00+07:00'),
      status: ScheduleStatus.UPCOMING,
    });
    const week = { from: '2026-11-23', to: '2026-11-29' };
    const schedules = (await as(
      http().get(`${base}/class-schedules`).query(week),
    ).expect(200)) as Body<{
      readOnly: boolean;
      schedules: {
        id: string;
        class: { name: string };
        teacher: { id: string };
      }[];
    }>;
    expect(schedules.body.data.readOnly).toBe(true);
    expect(schedules.body.data.schedules).toEqual([
      expect.objectContaining({
        id: lesson.id,
        class: expect.objectContaining({ name: 'Lớp HRM' }),
        teacher: expect.objectContaining({ id: teacherId }),
      }),
    ]);
    expect(
      (
        (await as(
          http()
            .get(`${base}/class-schedules`)
            .query({ ...week, teacherId: otherStaffId }),
        ).expect(200)) as Body<{ schedules: unknown[] }>
      ).body.data.schedules,
    ).toEqual([]);
    await as(http().get(`${otherBase}/class-schedules`).query(week)).expect(
      403,
    );
    await as(
      http().get(`${base}/class-schedules`).query(week),
      noPermission,
    ).expect(403);
    await as(
      http()
        .get(`${base}/class-schedules`)
        .query({ from: '2026-11-01', to: '2026-12-31' }),
    ).expect(400);
    // super_hrm xem lịch học mọi cơ sở.
    await as(http().get(`${base}/class-schedules`).query(week), hrmOnly).expect(
      200,
    );
    await as(http().delete(`${base}/teachers/${teacherId}`)).expect(409);
    await db
      .getRepository(E.schedule)
      .update(lesson.id, { status: ScheduleStatus.CANCELLED });
    await as(http().delete(`${base}/teachers/${teacherId}`)).expect(200);
    expect(
      await db.getRepository(E.staff).findOneByOrFail({ id: teacherId }),
    ).toMatchObject({ status: 'inactive' });

    // Dọn dữ liệu: các test sau đếm nhân viên/giáo viên của cơ sở.
    await db.getRepository(E.schedule).delete({ id: lesson.id });
    for (const id of [hiredId, teacherId]) {
      const account = await db
        .getRepository(E.userAccount)
        .findOneBy({ staffId: id });
      if (account) {
        await db.getRepository(E.userRole).delete({ userId: account.id });
        await db.getRepository(E.userAccount).delete({ id: account.id });
      }
      await db.getRepository(E.staff).delete({ id });
    }
  });

  it('seed quyền ghi HRM cho vai trò HRM', async () => {
    const superAdmin = await db
      .getRepository(E.role)
      .findOneByOrFail({ code: 'super_admin' });
    await new PermissionSeedService(db).onApplicationBootstrap();
    const scheduler = await db
      .getRepository(E.role)
      .findOneByOrFail({ code: 'hr_scheduler' });
    // Phòng ban dùng chung mọi chi nhánh: chỉ super_hrm quản lý, hr_scheduler không có quyền.
    const { id: departmentManage } = await db
      .getRepository(E.permission)
      .findOneByOrFail({ code: 'workShift.department.manage' });
    expect(
      await db
        .getRepository(E.rolePermission)
        .countBy({ roleId: scheduler.id, permissionId: departmentManage }),
    ).toBe(0);
    for (const code of [
      'workShift.assign',
      'workShift.employee.create',
      'workShift.employee.update',
      'workShift.attendance.correct',
    ]) {
      const { id: permissionId } = await db
        .getRepository(E.permission)
        .findOneByOrFail({ code });
      const grants = db.getRepository(E.rolePermission);
      expect(
        await grants.countBy({ roleId: superAdmin.id, permissionId }),
      ).toBe(0);
      expect(await grants.countBy({ roleId: scheduler.id, permissionId })).toBe(
        1,
      );
    }
  });

  it('trả danh sách nhân viên CSKH/Sale của cơ sở cho người được xem', async () => {
    const list = (
      (await http()
        .get(`/work-shifts/branches/${branchId}/employees`)
        .set('Authorization', token(viewer))
        .expect(200)) as Body<{
        employees: { id: string; employeeTypes: string[] }[];
        unclassified: number;
        canCreateEmployee: boolean;
      }>
    ).body.data;
    expect(list.employees).toEqual([
      expect.objectContaining({ id: otherStaffId, employeeTypes: ['cskh'] }),
    ]);
    expect(list.unclassified).toBeGreaterThanOrEqual(1);
    expect(list.canCreateEmployee).toBe(false);
    await http()
      .get(`/work-shifts/branches/${branchId}/employees`)
      .set('Authorization', token(noPermission))
      .expect(403);
  });

  it('cho phép người có quyền tạo nhân viên tại chi nhánh đích và dùng phòng ban ngừng hoạt động', async () => {
    const department = await db.getRepository(E.department).save({
      name: 'Kinh doanh',
      code: 'WS-SALE',
      status: 'active',
    });
    // Phòng ban dùng chung mọi chi nhánh, không gắn chi nhánh.
    const otherDepartment = await db.getRepository(E.department).save({
      name: 'Chăm sóc khách hàng',
      code: 'WS2-Care',
      status: 'active',
    });
    const inactiveDepartment = await db.getRepository(E.department).save({
      name: 'Ngừng hoạt động',
      code: 'WS-OFF',
      status: 'inactive',
    });
    const create = (actor: JwtPayload, target: string, data: object) =>
      http()
        .post(`/work-shifts/branches/${target}/employees`)
        .set('Authorization', token(actor))
        .send(data);
    const input = {
      code: '  NEW-SALE  ',
      name: '  Nhân viên mới  ',
      departmentId: department.id,
      email: 'new-sale@example.test',
    };

    await create(viewer, branchId, input).expect(403);
    await http()
      .get('/work-shifts/employee-branches')
      .set('Authorization', token(viewer))
      .expect(403);
    const choices = (await http()
      .get('/work-shifts/employee-branches')
      .set('Authorization', token(otherBranchScheduler))
      .expect(200)) as Body<{ id: string }[]>;
    expect(choices.body.data.map(({ id }) => id)).toEqual(
      expect.arrayContaining([branchId, otherBranchId]),
    );
    await http()
      .get(`/work-shifts/branches/${branchId}/employees`)
      .set('Authorization', token(otherBranchScheduler))
      .expect(403);
    await create(admin, branchId, { ...input, employeeType: 'ADMIN' }).expect(
      400,
    );
    await create(admin, branchId, { ...input, branchId: otherBranchId }).expect(
      400,
    );
    await create(admin, branchId, { ...input, name: '   ' }).expect(400);
    await create(admin, branchId, { ...input, email: undefined }).expect(400);
    await create(admin, branchId, { ...input, email: 'invalid-email' }).expect(
      400,
    );
    await create(admin, branchId, { ...input, departmentId: undefined }).expect(
      400,
    );
    await create(admin, branchId, {
      ...input,
      departmentId: randomUUID(),
    }).expect(400);
    const crossBranch = (await create(otherBranchScheduler, branchId, {
      ...input,
      code: 'CROSS-BRANCH',
      email: 'cross-branch@example.test',
      departmentId: inactiveDepartment.id,
    }).expect(201)) as Body<{ id: string }>;
    expect(
      await db.getRepository(E.staff).findOneByOrFail({
        id: crossBranch.body.data.id,
      }),
    ).toMatchObject({
      branchId,
      departmentId: inactiveDepartment.id,
      createdBy: otherBranchScheduler.userId,
    });
    const created = (
      (await create(admin, branchId, {
        ...input,
        email: input.email.toUpperCase(),
      })
        .expect('Cache-Control', 'no-store')
        .expect(201)) as Body<{
        id: string;
        code: string;
        name: string;
        credentials: { email: string; password: string };
      }>
    ).body.data;
    expect(created).toMatchObject({ code: 'NEW-SALE', name: 'Nhân viên mới' });
    await create(admin, branchId, input).expect(409);
    await create(admin, branchId, {
      ...input,
      code: 'OTHER-EMAIL',
      email: input.email,
    }).expect(409);
    expect(
      await db.getRepository(E.staff).findOneByOrFail({ id: created.id }),
    ).toMatchObject({
      branchId,
      departmentId: department.id,
      type: UserType.KINH_DOANH,
      status: 'active',
      createdBy: admin.userId,
    });
    const account = await db
      .getRepository(E.userAccount)
      .findOneByOrFail({ staffId: created.id });
    expect(account.email).toBe(input.email);
    expect(created.credentials.email).toBe(input.email);
    at('2026-11-27T07:30:00+07:00');
    const login = (await http()
      .post('/auth/staff/login')
      .send(created.credentials)
      .expect(200)) as Body<{ accessToken: string; userType: string }>;
    expect(login.body.data.userType).toBe(UserType.KINH_DOANH);
    const employeeToken = `Bearer ${login.body.data.accessToken}`;
    const snapshot = await adminSnapshot();
    await http()
      .post(`/work-shifts/branches/${branchId}/employee-assignments`)
      .set('Authorization', token(admin))
      .send({
        revision: snapshot.revision,
        assignments: [
          {
            personId: created.id,
            date: '2026-11-27',
            shiftId: `${branchId}-morning`,
            employeeType: 'sale',
          },
        ],
      })
      .expect(201);
    const todayView = (await http()
      .get('/work-shifts/me/today')
      .set('Authorization', employeeToken)
      .expect(200)) as Body<SelfView>;
    expect(todayView.body.data.assignments).toHaveLength(1);
    await http()
      .post(
        `/work-shifts/me/assignments/${todayView.body.data.assignments[0].id}/check-in`,
      )
      .set('Authorization', employeeToken)
      .attach('photo', JPEG, 'checkin.jpg')
      .expect(201);

    const catalog = (await http()
      .get(`/work-shifts/branches/${branchId}/employees`)
      .set('Authorization', token(admin))
      .expect(200)) as Body<{
      canCreateEmployee: boolean;
      employees: unknown[];
    }>;
    expect(catalog.body.data.canCreateEmployee).toBe(true);
    expect(catalog.body.data.employees).toContainEqual(
      expect.objectContaining({
        id: created.id,
        code: created.code,
        name: created.name,
        employeeTypes: ['cskh', 'sale'],
        department: department.name,
      }),
    );
    expect(catalog.body.data.employees).not.toContainEqual(
      expect.objectContaining({ credentials: expect.anything() }),
    );
    await create(hrmOnly, otherBranchId, {
      code: 'NEW-CSKH',
      name: 'Nhân viên CSKH',
      employeeType: 'cskh',
      departmentId: otherDepartment.id,
      email: 'new-cskh@example.test',
    }).expect(201);
    expect(
      await db.getRepository(E.staff).findOneByOrFail({ code: 'NEW-CSKH' }),
    ).toMatchObject({
      branchId: otherBranchId,
      type: UserType.KINH_DOANH,
      createdBy: hrmOnly.userId,
    });

    const path = `/work-shifts/branches/${branchId}/employees/${created.id}`;
    const update = {
      code: 'NV-UPDATED',
      name: 'Nhân viên đã sửa',
      departmentId: inactiveDepartment.id,
      phone: '0900000000',
      email: 'updated-employee@example.test',
    };
    const edit = (actor: JwtPayload, body = update) =>
      http().patch(path).set('Authorization', token(actor)).send(body);
    const readOnlyCatalog = (await http()
      .get(`/work-shifts/branches/${branchId}/employees`)
      .set('Authorization', token(viewer))
      .expect(200)) as Body<{ employees: Array<{ id: string }> }>;
    expect(
      readOnlyCatalog.body.data.employees.find(({ id }) => id === created.id),
    ).not.toHaveProperty('editProfile');
    await edit(viewer).expect(403);
    await edit(otherBranchScheduler).expect(403);
    await edit(admin, { ...update, email: 'viewer@example.test' }).expect(409);
    await edit(admin, { ...update, departmentId: randomUUID() }).expect(400);
    await http()
      .patch(`/work-shifts/branches/${otherBranchId}/employees/${created.id}`)
      .set('Authorization', token(hrmOnly))
      .send(update)
      .expect(404);
    await edit(hrmOnly).expect(200);
    expect(
      await db.getRepository(E.staff).findOneByOrFail({ id: created.id }),
    ).toMatchObject({ ...update, branchId, type: UserType.KINH_DOANH });
    expect(
      await db
        .getRepository(E.userAccount)
        .findOneByOrFail({ staffId: created.id }),
    ).toMatchObject({ id: account.id, email: update.email });
    await http()
      .post('/auth/staff/login')
      .send(created.credentials)
      .expect(401);
    await http()
      .post('/auth/staff/login')
      .send({ email: update.email, password: created.credentials.password })
      .expect(200);
    await edit(admin, { ...update, phone: '' }).expect(200);
    expect(
      (await db.getRepository(E.staff).findOneByOrFail({ id: created.id }))
        .phone,
    ).toBeNull();
  });

  it('quản lý phòng ban và hoàn tất hồ sơ chờ trong phạm vi phòng ban', async () => {
    const root = `/work-shifts/branches/${branchId}`;
    const departments = `${root}/departments`;
    const drafts = `${root}/employee-drafts`;
    const departmentInput = {
      code: 'WS-OPS',
      name: 'Vận hành',
      status: 'active',
    };
    const schedulerToken = token(admin);
    // Chỉ super_hrm thêm/sửa phòng ban; hr_scheduler của chi nhánh chỉ xem.
    for (const actor of [viewer, otherBranchScheduler, admin])
      await http()
        .post(departments)
        .set('Authorization', token(actor))
        .send(departmentInput)
        .expect(403);
    // CRM không còn route thêm phòng ban: chỉ thêm trên HRM.
    await http()
      .post('/department')
      .set('Authorization', schedulerToken)
      .send(departmentInput)
      .expect(404);
    const department = (
      (await http()
        .post(departments)
        .set('Authorization', token(hrmOnly))
        .send(departmentInput)
        .expect(201)) as Body<{ id: string }>
    ).body.data;
    const listFor = async (actor: JwtPayload) =>
      (
        (await http()
          .get(departments)
          .set('Authorization', token(actor))
          .expect(200)) as Body<{
          departments: { id: string }[];
          canManage: boolean;
        }>
      ).body.data;
    expect((await listFor(hrmOnly)).canManage).toBe(true);
    const departmentList = await listFor(admin);
    expect(departmentList.canManage).toBe(false);
    expect(departmentList.departments).toContainEqual(
      expect.objectContaining({ id: department.id }),
    );
    // Chi nhánh khác thấy cùng phòng ban: phòng ban không thuộc chi nhánh nào.
    const otherBranchList = (
      (await http()
        .get(`/work-shifts/branches/${otherBranchId}/departments`)
        .set('Authorization', token(otherBranchScheduler))
        .expect(200)) as Body<{ departments: { id: string }[] }>
    ).body.data;
    expect(otherBranchList.departments).toContainEqual(
      expect.objectContaining({ id: department.id }),
    );

    const employeeInput = {
      departmentId: department.id,
      code: 'PENDING-OPS',
      name: 'Đang chờ',
      email: 'pending-ops@example.test',
    };
    await http().get(drafts).set('Authorization', token(viewer)).expect(403);
    const pending = (
      (await http()
        .post(drafts)
        .set('Authorization', schedulerToken)
        .send(employeeInput)
        .expect(201)) as Body<{ id: string }>
    ).body.data;
    expect(pending).not.toHaveProperty('employeeType');
    expect(
      await db.getRepository(E.staff).countBy({ code: employeeInput.code }),
    ).toBe(0);
    await http()
      .post(drafts)
      .set('Authorization', schedulerToken)
      .send(employeeInput)
      .expect(409);
    await http()
      .post(`${root}/employees`)
      .set('Authorization', schedulerToken)
      .send(employeeInput)
      .expect(409);
    await http()
      .post(
        `/work-shifts/branches/${otherBranchId}/employee-drafts/${pending.id}/attach`,
      )
      .set('Authorization', token(hrmOnly))
      .expect(404);
    const draftPath = `${drafts}/${pending.id}`;
    await http()
      .patch(draftPath)
      .set('Authorization', schedulerToken)
      .send({ ...employeeInput, name: 'Đã chỉnh sửa' })
      .expect(200);
    await http()
      .patch(`${departments}/${department.id}`)
      .set('Authorization', schedulerToken)
      .send({ ...departmentInput, status: 'inactive' })
      .expect(403);
    await http()
      .patch(`${departments}/${department.id}`)
      .set('Authorization', token(hrmOnly))
      .send({ ...departmentInput, status: 'inactive' })
      .expect(200);
    expect(
      await db.getRepository(E.staff).countBy({ code: employeeInput.code }),
    ).toBe(0);
    const pendingList = (
      (await http()
        .get(drafts)
        .set('Authorization', schedulerToken)
        .expect(200)) as Body<unknown[]>
    ).body.data;
    expect(pendingList).toContainEqual(
      expect.objectContaining({ id: pending.id, name: 'Đã chỉnh sửa' }),
    );

    const attached = (await http()
      .post(`${draftPath}/attach`)
      .set('Authorization', token(hrmOnly))
      .expect('Cache-Control', 'no-store')
      .expect(201)) as Body<{
      credentials: { email: string; password: string };
    }>;
    const draftLogin = (await http()
      .post('/auth/staff/login')
      .send(attached.body.data.credentials)
      .expect(200)) as Body<{ accessToken: string; userType: string }>;
    expect(draftLogin.body.data.userType).toBe(UserType.KINH_DOANH);
    await http()
      .get('/work-shifts/me/today')
      .set('Authorization', `Bearer ${draftLogin.body.data.accessToken}`)
      .expect(200);
    await http()
      .post(`${draftPath}/attach`)
      .set('Authorization', schedulerToken)
      .expect(404);
    expect(
      await db
        .getRepository(E.staff)
        .findOneByOrFail({ code: employeeInput.code }),
    ).toMatchObject({
      branchId,
      departmentId: department.id,
      name: 'Đã chỉnh sửa',
    });
  });
  it('lý do lệch giờ: bắt buộc khi check-in muộn/check-out sớm, lưu lịch sử từng lần check', async () => {
    const created = await service.assignEmployees(admin, branchId, {
      revision: (await adminSnapshot()).revision,
      assignments: [
        {
          personId: employeeStaffId,
          date: '2026-12-01',
          shiftId: `${branchId}-morning`,
          employeeType: 'sale',
        },
        {
          personId: employeeStaffId,
          date: '2026-12-01',
          shiftId: `${branchId}-evening`,
          employeeType: 'sale',
        },
      ],
    });
    const late = created.roster.assignments.find(
      (a) => a.date === '2026-12-01' && a.start === '07:30',
    )!.id;
    const onTime = created.roster.assignments.find(
      (a) => a.date === '2026-12-01' && a.start === '13:30',
    )!.id;
    const files = (await readdir(photoDir)).length;
    // Đúng 07:30: chưa muộn (dưới 1 phút) nên không cần lý do; 07:31 đã muộn.
    at('2026-12-01T07:31:00+07:00');
    await self(late, 'check-in').expect(400);
    await self(late, 'check-in', employee, '   ').expect(400);
    await self(late, 'check-in', employee, 'x'.repeat(501)).expect(400);
    expect((await readdir(photoDir)).length).toBe(files); // Không để lại ảnh.
    const view = (
      (await self(late, 'check-in', employee, '  Kẹt xe  ').expect(
        201,
      )) as Body<SelfView & { assignments: { checks: unknown[] }[] }>
    ).body.data;
    expect(view.assignments.find((a) => a.id === late)?.checks).toEqual([
      {
        type: 'check-in',
        checkAt: new Date(now).toISOString(),
        reason: 'Kẹt xe',
        photoId: expect.any(String) as unknown,
      },
    ]);
    // Check-out sớm trước 13:30 phải có lý do; check-out cũng bắt buộc ảnh.
    at('2026-12-01T13:00:00+07:00');
    const filesBeforeCheckOut = (await readdir(photoDir)).length;
    await http()
      .post(`/work-shifts/me/assignments/${late}/check-out`)
      .set('Authorization', token(employee))
      .field('reason', 'Đi khám bệnh')
      .expect(400); // Thiếu ảnh.
    await http()
      .post(`/work-shifts/me/assignments/${late}/check-out`)
      .set('Authorization', token(employee))
      .attach('photo', Buffer.from('<html>x</html>'), 'fake.jpg')
      .field('reason', 'Đi khám bệnh')
      .expect(400); // Không phải ảnh.
    await self(late, 'check-out').expect(400);
    await self(late, 'check-out', employee, 'y'.repeat(501)).expect(400);
    expect((await readdir(photoDir)).length).toBe(filesBeforeCheckOut); // Lỗi không để lại ảnh.
    await self(late, 'check-out', employee, 'Đi khám bệnh').expect(201);
    // Ca chiều check-in sớm và check-out đúng giờ: lý do gửi kèm bị bỏ qua.
    at('2026-12-01T13:05:00+07:00');
    await self(onTime, 'check-in', employee, 'không cần').expect(201);
    at('2026-12-01T20:00:00+07:00');
    await self(onTime, 'check-out', employee, 'không cần').expect(201);

    const rows = await db
      .getRepository(E.workAttendanceCheck)
      .find({ where: { scopeBranchId: branchId }, order: { checkAt: 'ASC' } });
    const today = rows.filter((r) => [late, onTime].includes(r.assignmentId));
    expect(
      today.map((r) => [r.assignmentId, r.type, r.reason ?? null]),
    ).toEqual([
      [late, 'check-in', 'Kẹt xe'],
      [late, 'check-out', 'Đi khám bệnh'],
      [onTime, 'check-in', null],
      [onTime, 'check-out', null],
    ]);
    for (const row of today) {
      expect(row.usersId).toBe(employee.userId);
      expect(row.description ?? null).toBeNull();
      expect(new Date(row.checkAt).getTime()).toBe(
        new Date(row.createdAt).getTime(),
      );
    }
    expect(today.map((r) => typeof r.photoId)).toEqual([
      'string',
      'string',
      'string',
      'string',
    ]);
    // Ảnh check-out: nhân viên xem ảnh của mình, admin cơ sở xem được.
    const checkOutPhotoId = today[1].photoId as string;
    expect(
      await db
        .getRepository(E.fileObject)
        .findOneByOrFail({ id: checkOutPhotoId }),
    ).toMatchObject({ mimeType: 'image/jpeg', uploadedBy: employee.userId });
    const ownCheckOut = await http()
      .get(`/work-shifts/me/attendance-photos/${checkOutPhotoId}`)
      .set('Authorization', token(employee))
      .buffer(true)
      .parse(binary)
      .expect(200);
    expect(Buffer.compare(ownCheckOut.body as Buffer, JPEG)).toBe(0);
    await http()
      .get(
        `/work-shifts/branches/${branchId}/attendance-photos/${checkOutPhotoId}`,
      )
      .set('Authorization', token(admin))
      .buffer(true)
      .parse(binary)
      .expect(200);

    // HRM đọc lịch sử check theo cơ sở; khác cơ sở bị chặn.
    type ChecksView = {
      canCorrect: boolean;
      checks: {
        id: string;
        type: string;
        assignmentId: string;
        reason: string | null;
        deviationMinutes: number;
        corrected: boolean;
        personId: string | null;
      }[];
    };
    const list = (
      actor: JwtPayload,
      query = { from: '2026-12-01', to: '2026-12-01' },
    ) =>
      http()
        .get(`/work-shifts/branches/${branchId}/attendance-checks`)
        .query(query)
        .set('Authorization', token(actor));
    const listed = ((await list(admin).expect(200)) as Body<ChecksView>).body
      .data;
    expect(listed.canCorrect).toBe(true);
    expect(listed.checks.map((c) => [c.type, c.deviationMinutes])).toEqual([
      ['check-out', 0],
      ['check-in', 0],
      ['check-out', 30],
      ['check-in', 1],
    ]);
    expect(listed.checks[3]).toMatchObject({
      assignmentId: late,
      personId: employeeStaffId,
      reason: 'Kẹt xe',
      corrected: false,
    });
    const viewerList = ((await list(viewer).expect(200)) as Body<ChecksView>)
      .body.data;
    expect(viewerList.canCorrect).toBe(false);
    await list(otherBranchScheduler).expect(403);
    await list(employee).expect(403);
    await list(admin, { from: '2026-12-01', to: '2026-11-30' }).expect(400);

    // Nhân sự sửa giờ check-in (gửi trễ): roster và lịch sử đồng bộ, created_at giữ nguyên.
    const checkInRow = today[0];
    const correct = (
      actor: JwtPayload,
      body: Record<string, unknown>,
      id = checkInRow.id,
    ) =>
      http()
        .patch(`/work-shifts/branches/${branchId}/attendance-checks/${id}`)
        .set('Authorization', token(actor))
        .send(body);
    const fixed = '2026-12-01T07:29:00+07:00';
    await correct(viewer, { checkAt: fixed, note: 'Mất mạng' }).expect(403);
    await correct(otherBranchScheduler, { checkAt: fixed, note: 'x' }).expect(
      403,
    );
    await correct(admin, { checkAt: fixed, note: '' }).expect(400);
    await correct(admin, { checkAt: fixed }).expect(400);
    await correct(admin, {
      checkAt: '2026-12-02T07:29:00+07:00',
      note: 'x',
    }).expect(400); // Khác ngày/tương lai.
    await correct(admin, {
      checkAt: '2026-12-01T13:10:00+07:00',
      note: 'x',
    }).expect(400); // Sau giờ check-out.
    await correct(admin, { checkAt: fixed, note: 'x' }, randomUUID()).expect(
      404,
    );
    const corrected = (
      (await correct(admin, {
        checkAt: fixed,
        note: 'Mất mạng lúc chấm',
      }).expect(200)) as Body<
        ChecksView['checks'][number] & { checkAt: string; createdAt: string }
      >
    ).body.data;
    expect(corrected).toMatchObject({
      corrected: true,
      deviationMinutes: 0,
      reason: 'Kẹt xe',
      checkAt: new Date(fixed).toISOString(),
      createdAt: new Date('2026-12-01T07:31:00+07:00').toISOString(),
    });
    const snapshot = await adminSnapshot();
    expect(
      snapshot.roster.attendance.find((r) => r.assignmentId === late),
    ).toMatchObject({ source: 'self', checkIn: new Date(fixed).toISOString() });
    const audit = await db.getRepository(E.auditLog).findBy({
      entityType: 'work-shifts',
      action: 'correct-attendance-check',
    });
    expect(audit).toHaveLength(1);
    // Bản ghi đã chuyển sang admin chấm thì không sửa giờ check được nữa.
    await adminPut(snapshot, [
      ...snapshot.roster.attendance.filter((r) => r.assignmentId !== late),
      {
        ...snapshot.roster.attendance.find((r) => r.assignmentId === late),
        source: 'admin',
        note: 'Quản trị viên chấm lại',
      },
    ]).expect(200);
    await correct(admin, { checkAt: fixed, note: 'x' }).expect(409);
  });
});
