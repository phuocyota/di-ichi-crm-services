import { randomUUID } from 'crypto';
import { hash } from 'bcryptjs';
import * as jwt from 'jsonwebtoken';
import { DataType, newDb } from 'pg-mem';
import { DataSource } from 'typeorm';
import { UserType } from 'src/common/enum/user-type.enum';
import { StudentStatus } from 'src/common/enum/student-status.enum';
import { CRM_ENTITIES, CRM_ENTITY_MAP } from '../entities';
import { UserStatus } from '../user-account/user-account.enum';
import { AuthService } from './auth.service';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';

describe('AuthService integration', () => {
  let dataSource: DataSource;
  let service: AuthService;
  let userId: string;
  let staffUserId: string;
  let studentUserId: string;
  const jwtSecret = 'test-login-secret';

  beforeAll(async () => {
    const database = newDb({ autoCreateForeignKeyIndices: true });
    database.public.registerFunction({
      name: 'current_database',
      implementation: () => 'auth_test',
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

    const role = await dataSource.getRepository(CRM_ENTITY_MAP.role).save({
      code: 'super_admin',
      name: 'Quản trị',
    });
    const user = await dataSource
      .getRepository(CRM_ENTITY_MAP.userAccount)
      .save({
        email: 'admin@example.com',
        passwordHash: await hash('StrongPassword123', 12),
        status: UserStatus.ACTIVE,
      });
    userId = user.id;
    await dataSource.getRepository(CRM_ENTITY_MAP.userRole).save({
      userId,
      roleId: role.id,
    });

    const branch = await dataSource.getRepository(CRM_ENTITY_MAP.branch).save({
      code: 'TEST-BRANCH',
      name: 'Cơ sở Đà Lạt',
      status: 'active',
    });
    const staff = await dataSource.getRepository(CRM_ENTITY_MAP.staff).save({
      code: 'TEST-STAFF',
      branchId: branch.id,
      name: 'Nhân viên Đà Lạt',
      type: UserType.KINH_DOANH,
      status: 'active',
    });
    const staffUser = await dataSource
      .getRepository(CRM_ENTITY_MAP.userAccount)
      .save({
        staffId: staff.id,
        email: 'staff@example.com',
        passwordHash: await hash('123456', 12),
        status: UserStatus.ACTIVE,
      });
    staffUserId = staffUser.id;

    const student = await dataSource
      .getRepository(CRM_ENTITY_MAP.student)
      .save({
        code: 'TEST-STUDENT',
        branchId: branch.id,
        name: 'Học sinh thử nghiệm',
        status: StudentStatus.ACTIVE,
        birthDateEstimated: false,
      });
    const studentUser = await dataSource
      .getRepository(CRM_ENTITY_MAP.userAccount)
      .save({
        studentId: student.id,
        email: 'student@example.com',
        passwordHash: await hash('student-password', 12),
        status: UserStatus.ACTIVE,
      });
    studentUserId = studentUser.id;

    service = new AuthService(
      dataSource.getRepository(CRM_ENTITY_MAP.userAccount),
      dataSource.getRepository(CRM_ENTITY_MAP.userRole),
    );
    process.env.JWT_SECRET = jwtSecret;
  });

  afterAll(async () => {
    delete process.env.JWT_SECRET;
    if (dataSource?.isInitialized) await dataSource.destroy();
  });

  it('rejects an orphan account even if it holds the legacy super_admin role', async () => {
    await expect(
      service.login({
        email: 'admin@example.com',
        password: 'StrongPassword123',
      }),
    ).rejects.toMatchObject({ status: 403 });
  });
  it('returns explicit branch scope and updates the last login for a linked ADMIN', async () => {
    const branch = await dataSource
      .getRepository(CRM_ENTITY_MAP.branch)
      .findOneByOrFail({ code: 'TEST-BRANCH' });
    const staff = await dataSource.getRepository(CRM_ENTITY_MAP.staff).save({
      code: 'TEST-ADMIN',
      branchId: branch.id,
      name: 'Branch admin',
      type: UserType.ADMIN,
      status: 'active',
    });
    const admin = await dataSource
      .getRepository(CRM_ENTITY_MAP.userAccount)
      .save({
        staffId: staff.id,
        email: 'branch.admin@example.com',
        passwordHash: await hash('StrongPassword123', 4),
        status: UserStatus.ACTIVE,
      });
    const result = await service.login({
      email: 'BRANCH.ADMIN@example.com',
      password: 'StrongPassword123',
    });

    expect(Object.keys(result).sort()).toEqual(
      [
        'accessToken',
        'deviceId',
        'userId',
        'userType',
        'branchId',
        'adminScope',
      ].sort(),
    );
    expect(typeof result.accessToken).toBe('string');
    expect(typeof result.deviceId).toBe('string');
    expect(result.userId).toBe(admin.id);
    expect(result.adminScope).toBe('branch');
    expect(result.branchId).toBe(branch.id);
    expect(result.userType).toBe(UserType.ADMIN);
    const payload = jwt.verify(result.accessToken, jwtSecret) as {
      userId: string;
      userType: UserType;
      deviceId: string;
      iat: number;
      exp: number;
    };
    expect(payload).toMatchObject({
      userId: admin.id,
      userType: UserType.ADMIN,
      deviceId: result.deviceId,
    });
    expect(payload.exp - payload.iat).toBe(30 * 24 * 60 * 60);

    const user = await dataSource
      .getRepository(CRM_ENTITY_MAP.userAccount)
      .findOneByOrFail({ id: admin.id });
    expect(user.lastLoginAt).toBeInstanceOf(Date);
  });

  it('từ chối khi mật khẩu không đúng', async () => {
    await expect(
      service.login({
        email: 'admin@example.com',
        password: 'wrong-password',
      }),
    ).rejects.toMatchObject({ status: 401 });
  });

  it('logs in staff and returns branch information', async () => {
    const result = await service.staffLogin({
      email: 'STAFF@example.com',
      password: '123456',
    });

    expect(result).toMatchObject({
      userId: staffUserId,
      userType: UserType.KINH_DOANH,
      fullName: 'Nhân viên Đà Lạt',
    });
    expect(typeof result.accessToken).toBe('string');
    expect(typeof result.branchId).toBe('string');
  });

  it('đăng nhập chung trả đúng loại tài khoản cho nhân viên và học sinh', async () => {
    await expect(
      service.portalLogin({ email: 'staff@example.com', password: '123456' }),
    ).resolves.toMatchObject({
      userId: staffUserId,
      userType: UserType.KINH_DOANH,
      fullName: 'Nhân viên Đà Lạt',
    });
    await expect(
      service.portalLogin({
        email: 'student@example.com',
        password: 'student-password',
      }),
    ).resolves.toMatchObject({
      userId: studentUserId,
      userType: UserType.STUDENT,
      fullName: 'Học sinh thử nghiệm',
    });
    for (const email of [
      'staff@example.com',
      'student@example.com',
      'khong-ton-tai@example.com',
    ])
      await expect(
        service.portalLogin({ email, password: 'sai-mat-khau' }),
      ).rejects.toMatchObject({ status: 401 });
  });
  it('rejects a non-staff account on the staff login endpoint', async () => {
    await expect(
      service.staffLogin({
        email: 'admin@example.com',
        password: 'StrongPassword123',
      }),
    ).rejects.toMatchObject({ status: 403 });
  });

  it('đăng nhập SUPER_HRM chỉ có tài khoản user, không gắn chi nhánh', async () => {
    const repo = dataSource.getRepository(CRM_ENTITY_MAP.userAccount);
    const role = await dataSource
      .getRepository(CRM_ENTITY_MAP.role)
      .save({ code: 'super_hrm', name: 'Nhân sự phân lịch toàn hệ thống' });
    const hrm = await repo.save({
      email: 'hrm@example.com',
      passwordHash: await hash('hrm-password', 12),
      status: UserStatus.ACTIVE,
    });
    await dataSource
      .getRepository(CRM_ENTITY_MAP.userRole)
      .save({ userId: hrm.id, roleId: role.id });

    const result = await service.staffLogin({
      email: 'hrm@example.com',
      password: 'hrm-password',
    });
    expect(result).toMatchObject({
      userId: hrm.id,
      userType: UserType.SUPER_HRM,
    });
    expect(result.branchId).toBeUndefined();
    const payload = jwt.verify(result.accessToken, jwtSecret) as JwtPayload;
    expect(payload.userType).toBe(UserType.SUPER_HRM);
    expect(payload.branchId).toBeUndefined();
    // Không dùng được đăng nhập CRM.
    await expect(
      service.login({ email: 'hrm@example.com', password: 'hrm-password' }),
    ).rejects.toMatchObject({ status: 403 });

    // Vai trò cùng mã nhưng thuộc một chi nhánh không được công nhận.
    const branch = await dataSource
      .getRepository(CRM_ENTITY_MAP.branch)
      .findOneByOrFail({ code: 'TEST-BRANCH' });
    await dataSource
      .getRepository(CRM_ENTITY_MAP.role)
      .update(role.id, { scopeBranchId: branch.id });
    await expect(
      service.staffLogin({
        email: 'hrm@example.com',
        password: 'hrm-password',
      }),
    ).rejects.toMatchObject({ status: 403 });
    await dataSource
      .getRepository(CRM_ENTITY_MAP.role)
      .update(role.id, { scopeBranchId: null });
  });

  it('nhân sự HRM chi nhánh: bắt buộc vai trò hr_scheduler, chỉ đăng nhập ứng dụng HRM', async () => {
    const branch = await dataSource
      .getRepository(CRM_ENTITY_MAP.branch)
      .findOneByOrFail({ code: 'TEST-BRANCH' });
    const staff = await dataSource.getRepository(CRM_ENTITY_MAP.staff).save({
      code: 'TEST-HRM',
      branchId: branch.id,
      name: 'Nhân sự Đà Lạt',
      type: UserType.HRM,
      status: 'active',
    });
    const account = await dataSource
      .getRepository(CRM_ENTITY_MAP.userAccount)
      .save({
        staffId: staff.id,
        email: 'branch-hrm@example.com',
        passwordHash: await hash('hrm-password', 12),
        status: UserStatus.ACTIVE,
      });
    const credentials = {
      email: 'branch-hrm@example.com',
      password: 'hrm-password',
    };
    // Chưa có vai trò hr_scheduler: không đăng nhập được.
    await expect(service.staffLogin(credentials)).rejects.toMatchObject({
      status: 403,
    });
    const role = await dataSource
      .getRepository(CRM_ENTITY_MAP.role)
      .save({ code: 'hr_scheduler', name: 'Nhân sự phân lịch' });
    await dataSource
      .getRepository(CRM_ENTITY_MAP.userRole)
      .save({ userId: account.id, roleId: role.id });

    const result = await service.staffLogin(credentials);
    expect(result).toMatchObject({
      userId: account.id,
      userType: UserType.HRM,
      branchId: branch.id,
      fullName: 'Nhân sự Đà Lạt',
    });
    const payload = jwt.verify(result.accessToken, jwtSecret) as JwtPayload;
    expect(payload).toMatchObject({
      userType: UserType.HRM,
      branchId: branch.id,
    });
    // Không dùng được đăng nhập CRM.
    await expect(service.login(credentials)).rejects.toMatchObject({
      status: 403,
    });
  });

  it('đăng nhập tài khoản học sinh không cần liên kết staff', async () => {
    const result = await service.studentLogin({
      email: 'STUDENT@example.com',
      password: 'student-password',
    });

    expect(result).toMatchObject({
      userId: studentUserId,
      userType: UserType.STUDENT,
      fullName: 'Học sinh thử nghiệm',
    });
    const payload = jwt.verify(result.accessToken, jwtSecret) as {
      userId: string;
      userType: UserType;
    };
    expect(payload).toMatchObject({
      userId: studentUserId,
      userType: UserType.STUDENT,
    });
  });

  it('từ chối tài khoản không phải học sinh trên student login', async () => {
    await expect(
      service.studentLogin({
        email: 'admin@example.com',
        password: 'StrongPassword123',
      }),
    ).rejects.toMatchObject({ status: 403 });
  });
  it('blocks a soft-deleted active student on both login endpoints', async () => {
    const account = await dataSource
      .getRepository(CRM_ENTITY_MAP.userAccount)
      .findOneByOrFail({ id: studentUserId });
    await dataSource
      .getRepository(CRM_ENTITY_MAP.student)
      .update(account.studentId!, { deletedAt: new Date() });
    const credentials = {
      email: 'student@example.com',
      password: 'student-password',
    };
    await expect(service.studentLogin(credentials)).rejects.toMatchObject({
      status: 403,
    });
    await expect(service.login(credentials)).rejects.toMatchObject({
      status: 403,
    });
  });
  it('trả hồ sơ của nhân viên đang đăng nhập', async () => {
    await expect(
      service.staffProfile({
        userId: staffUserId,
        userType: UserType.KINH_DOANH,
      }),
    ).resolves.toMatchObject({
      userId: staffUserId,
      email: 'staff@example.com',
      code: 'TEST-STAFF',
      name: 'Nhân viên Đà Lạt',
      branchName: 'Cơ sở Đà Lạt',
      departmentName: null,
    });
    await expect(
      service.staffProfile({
        userId: studentUserId,
        userType: UserType.STUDENT,
      }),
    ).rejects.toMatchObject({ status: 403 });
  });

  describe('changeStaffPassword', () => {
    const staffPayload = () =>
      ({ userId: staffUserId, userType: UserType.KINH_DOANH }) as JwtPayload;

    it('từ chối tài khoản học sinh', async () => {
      await expect(
        service.changeStaffPassword(
          { userId: studentUserId, userType: UserType.STUDENT },
          { currentPassword: 'student-password', newPassword: 'NewPass123' },
        ),
      ).rejects.toMatchObject({ status: 403 });
    });

    it('từ chối khi mật khẩu hiện tại sai', async () => {
      await expect(
        service.changeStaffPassword(staffPayload(), {
          currentPassword: 'wrong-password',
          newPassword: 'NewPass123',
        }),
      ).rejects.toMatchObject({ status: 400 });
    });

    it('đổi mật khẩu, thu hồi phiên cũ và đăng nhập được bằng mật khẩu mới', async () => {
      const repo = dataSource.getRepository(CRM_ENTITY_MAP.userAccount);
      const before = await repo.findOneByOrFail({ id: staffUserId });

      await expect(
        service.changeStaffPassword(staffPayload(), {
          currentPassword: '123456',
          newPassword: 'NewPass123',
        }),
      ).resolves.toEqual({ changed: true });

      const after = await repo.findOneByOrFail({ id: staffUserId });
      expect(after.tokenVersion).toBe(before.tokenVersion + 1);
      await expect(
        service.staffLogin({ email: 'staff@example.com', password: '123456' }),
      ).rejects.toMatchObject({ status: 401 });
      await expect(
        service.staffLogin({
          email: 'staff@example.com',
          password: 'NewPass123',
        }),
      ).resolves.toMatchObject({ userId: staffUserId });
    });
  });
});
