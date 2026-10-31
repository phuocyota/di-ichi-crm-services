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

  it('rejects a non-staff account on the staff login endpoint', async () => {
    await expect(
      service.staffLogin({
        email: 'admin@example.com',
        password: 'StrongPassword123',
      }),
    ).rejects.toMatchObject({ status: 403 });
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
});
