import { randomUUID } from 'crypto';
import { compare, hash } from 'bcryptjs';
import * as jwt from 'jsonwebtoken';
import { DataType, newDb } from 'pg-mem';
import { DataSource } from 'typeorm';
import { UserType } from 'src/common/enum/user-type.enum';
import { CRM_ENTITIES, CRM_ENTITY_MAP } from '../entities';
import { UserStatus } from '../user-account/user-account.enum';
import { AuthService } from './auth.service';

describe('AuthService integration', () => {
  let dataSource: DataSource;
  let service: AuthService;
  let userId: string;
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

    service = new AuthService(
      dataSource.getRepository(CRM_ENTITY_MAP.userAccount),
      dataSource.getRepository(CRM_ENTITY_MAP.userRole),
      dataSource,
    );
    process.env.JWT_SECRET = jwtSecret;
  });

  afterAll(async () => {
    delete process.env.JWT_SECRET;
    if (dataSource?.isInitialized) await dataSource.destroy();
  });

  it('phát token, lưu session và cập nhật lần đăng nhập cuối', async () => {
    const result = await service.login(
      { email: 'ADMIN@example.com', password: 'StrongPassword123' },
      { ipAddress: '127.0.0.1', userAgent: 'jest' },
    );

    const payload = jwt.verify(result.accessToken, jwtSecret) as {
      userId: string;
      userType: UserType;
      deviceId: string;
    };
    expect(payload).toMatchObject({ userId, userType: UserType.ADMIN });
    expect(result.user.roles).toEqual(['super_admin']);

    const session = await dataSource
      .getRepository(CRM_ENTITY_MAP.authSession)
      .createQueryBuilder('session')
      .addSelect('session.refreshTokenHash')
      .where('session.id = :id', { id: payload.deviceId })
      .getOneOrFail();
    expect(await compare(result.refreshToken, session.refreshTokenHash)).toBe(
      true,
    );
    expect(session.ipAddress).toBe('127.0.0.1');

    const user = await dataSource
      .getRepository(CRM_ENTITY_MAP.userAccount)
      .findOneByOrFail({ id: userId });
    expect(user.lastLoginAt).toBeInstanceOf(Date);
  });

  it('từ chối khi mật khẩu không đúng và không tạo session', async () => {
    const before = await dataSource
      .getRepository(CRM_ENTITY_MAP.authSession)
      .count();

    await expect(
      service.login(
        { email: 'admin@example.com', password: 'wrong-password' },
        {},
      ),
    ).rejects.toMatchObject({ status: 401 });

    expect(
      await dataSource.getRepository(CRM_ENTITY_MAP.authSession).count(),
    ).toBe(before);
  });
});
