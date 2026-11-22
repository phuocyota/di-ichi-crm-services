import { BranchTransactionService } from 'src/common/branch-scope/branch-transaction.service';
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
import { Reflector } from '@nestjs/core';
import type { INestApplication, ExecutionContext } from '@nestjs/common';
import request from 'supertest';
import * as jwt from 'jsonwebtoken';
import { compare } from 'bcryptjs';
import { CRM_ENTITIES, CRM_ENTITY_MAP as E } from '../entities';
import { PermissionSeedService } from 'src/modules/permission/permission-seed.service';
import { AuthGuard } from 'src/common/guard/auth.guard';
import { UserType } from 'src/common/enum/user-type.enum';
import { UserStatus } from '../user-account/user-account.enum';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { AuthService } from '../auth/auth.service';
import { SystemSettingsController } from './system-settings.controller';
import { SystemSettingsService } from './system-settings.service';
import type { SettingsEmployeeDto } from './system-settings.dto';

describe('System Settings real database and HTTP workflow', () => {
  let db: DataSource,
    service: SystemSettingsService,
    app: INestApplication<Server>,
    admin: JwtPayload;
  let branchId: string,
    roleId: string,
    staffId: string,
    accountId: string,
    readPermission: string,
    createPermission: string;
  const secret = 'system-settings-test-secret';
  const originalSecret = process.env.JWT_SECRET;
  const sign = (actor: JwtPayload) =>
    jwt.sign({ ...actor, tokenVersion: 0 }, secret, { expiresIn: '5m' });
  const dto = (): SettingsEmployeeDto => ({
    code: 'API-EMP',
    branchId,
    name: 'API Employee',
    type: 'TEACHER',
    status: 'active',
    email: 'employee.api@example.test',
    roleIds: [roleId],
    accountStatus: UserStatus.ACTIVE,
    password: 'EmployeePassword2026!',
  });
  beforeAll(async () => {
    const memory = newDb({ autoCreateForeignKeyIndices: true });
    memory.public.registerFunction({
      name: 'current_database',
      implementation: () => 'settings_test',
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
    memory.public.registerFunction({
      name: 'btrim',
      args: [DataType.text],
      returns: DataType.text,
      implementation: (s: string) => s.trim(),
    });
    db = memory.adapters.createTypeormDataSource({
      type: 'postgres',
      entities: CRM_ENTITIES,
      synchronize: true,
    }) as DataSource;
    await db.initialize();
    installPgMemHttpFunctions(memory, db);
    await db.query(
      'CREATE UNIQUE INDEX uq_user_email_normalized ON "user" (LOWER(BTRIM(email)))',
    );
    await new PermissionSeedService(db).onApplicationBootstrap();
    await db.getRepository(E.role).save({ code: 'student', name: 'Học sinh' });
    const branch = await db
      .getRepository(E.branch)
      .save({ code: 'TEST', name: 'Test Branch', status: 'active' });
    branchId = branch.id;
    const owner = await db.getRepository(E.staff).save({
      code: 'OWNER',
      branchId,
      name: 'Owner',
      type: 'ADMIN',
      status: 'active',
    });
    const account = await db.getRepository(E.userAccount).save({
      staffId: owner.id,
      email: 'owner@example.test',
      status: UserStatus.ACTIVE,
      passwordHash: 'not-used-for-login',
    });
    admin = { userId: account.id, userType: UserType.ADMIN };
    process.env.JWT_SECRET = secret;
    service = new SystemSettingsService(db);
    const module = await Test.createTestingModule({
      controllers: [SystemSettingsController],
      providers: [
        ...HTTP_GLOBAL_PROVIDERS,
        BranchTransactionService,
        SystemSettingsService,
        { provide: DataSource, useValue: db },
      ],
    }).compile();
    app = module.createNestApplication();
    configureHttpApplication(app);
    await app.init();
    readPermission = (
      await db
        .getRepository(E.permission)
        .findOneByOrFail({ code: 'student.read' })
    ).id;
    createPermission = (
      await db
        .getRepository(E.permission)
        .findOneByOrFail({ code: 'student.create' })
    ).id;
  });
  afterAll(async () => {
    await app?.close();
    if (db?.isInitialized) await db.destroy();
    if (originalSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = originalSecret;
  });

  it('requires authentication, rejects non-admins and validates unsupported employee fields', async () => {
    await request(app.getHttpServer()).get('/system-settings').expect(401);
    await request(app.getHttpServer())
      .get('/system-settings')
      .set(
        'Authorization',
        `Bearer ${sign({ ...admin, userType: UserType.TEACHER })}`,
      )
      .expect(401); // Token role no longer matches the authoritative staff record.
    await request(app.getHttpServer())
      .post('/system-settings/employees')
      .set('Authorization', `Bearer ${sign(admin)}`)
      .send({ ...dto(), managerId: randomUUID() })
      .expect(400);
    for (const email of [undefined, null, '', 'invalid']) {
      await request(app.getHttpServer())
        .post('/system-settings/employees')
        .set('Authorization', `Bearer ${sign(admin)}`)
        .send({ ...dto(), email })
        .expect(400);
    }
  });
  it('creates a role with real permissions and atomically creates a staff-linked login account', async () => {
    const role = await service.saveRole(admin, {
      code: 'api_teacher',
      name: 'API Teachers',
      permissionIds: [readPermission],
    });
    roleId = role.id;
    const result = await request(app.getHttpServer())
      .post('/system-settings/employees')
      .set('Authorization', `Bearer ${sign(admin)}`)
      .send(dto())
      .expect(201);
    const data = result.body as { data: { id: string; accountId: string } };
    staffId = data.data.id;
    accountId = data.data.accountId;
    const account = await db
      .getRepository(E.userAccount)
      .createQueryBuilder('a')
      .addSelect('a.passwordHash')
      .where('a.id = :id', { id: accountId })
      .getOneOrFail();
    expect(account.staffId).toBe(staffId);
    expect(await compare(dto().password!, account.passwordHash)).toBe(true);
    expect(
      await db.getRepository(E.userRole).countBy({ userId: accountId, roleId }),
    ).toBe(1);
    const snapshot = await service.snapshot(admin);
    expect(snapshot.staff.some((s) => s.id === staffId)).toBe(true);
    expect(snapshot.accounts.find((a) => a.id === accountId)?.displayName).toBe(
      'API Employee',
    );
    expect(
      snapshot.rolePermissions.some(
        (p) => p.roleId === roleId && p.permissionId === readPermission,
      ),
    ).toBe(true);
    expect(JSON.stringify(snapshot)).not.toContain('EmployeePassword2026!');
    expect(JSON.stringify(snapshot)).not.toContain('passwordHash');
  });
  it('keeps contact edits durable without forcing logout, and rejects duplicate email without creating staff', async () => {
    const { password, ...fields } = dto();
    const before = Number(
      (await db.getRepository(E.userAccount).findOneByOrFail({ id: accountId }))
        .tokenVersion,
    );
    await service.saveEmployee(
      admin,
      { ...fields, phone: '0900000000' },
      staffId,
    );
    expect(
      (await db.getRepository(E.staff).findOneByOrFail({ id: staffId })).phone,
    ).toBe('0900000000');
    expect(
      Number(
        (
          await db
            .getRepository(E.userAccount)
            .findOneByOrFail({ id: accountId })
        ).tokenVersion,
      ),
    ).toBe(before);
    const count = await db.getRepository(E.staff).count();
    await expect(
      service.saveEmployee(admin, {
        ...dto(),
        code: 'DUP',
        email: 'OWNER@EXAMPLE.TEST',
      }),
    ).rejects.toMatchObject({ status: 409 });
    expect(await db.getRepository(E.staff).count()).toBe(count);
    expect(password).toBeDefined();
  });
  it('persists role assignment and permission replacements, protects seeded roles and rejects invalid references', async () => {
    await service.permissions(admin, roleId, [
      readPermission,
      createPermission,
    ]);
    expect(await db.getRepository(E.rolePermission).countBy({ roleId })).toBe(
      2,
    );
    await service.assignRoles(admin, accountId, []);
    expect(
      await db.getRepository(E.userRole).countBy({ userId: accountId }),
    ).toBe(0);
    await service.assignRoles(admin, accountId, [roleId]);
    expect(
      await db.getRepository(E.userRole).countBy({ userId: accountId, roleId }),
    ).toBe(1);
    await expect(
      service.assignRoles(admin, accountId, [randomUUID()]),
    ).rejects.toMatchObject({ status: 400 });
    expect(
      await db.getRepository(E.userRole).countBy({ userId: accountId, roleId }),
    ).toBe(1);
    const reserved = await db
      .getRepository(E.role)
      .findOneByOrFail({ code: 'super_admin' });
    await expect(
      service.permissions(admin, reserved.id, []),
    ).rejects.toMatchObject({ status: 400 });
    await expect(
      service.assignRoles(admin, accountId, [reserved.id]),
    ).rejects.toMatchObject({ status: 400 });
    await expect(service.removeRole(admin, reserved.id)).rejects.toMatchObject({
      status: 400,
    });
    await expect(service.removeRole(admin, roleId)).rejects.toMatchObject({
      status: 400,
    });
  });
  it('locks/unlocks accounts and resets passwords while invalidating previous tokens', async () => {
    const auth = new AuthService(
      db.getRepository(E.userAccount),
      db.getRepository(E.userRole),
    );
    const oldLogin = await auth.staffLogin({
      email: 'employee.api@example.test',
      password: 'EmployeePassword2026!',
    });
    await service.lock(admin, accountId, true);
    await expect(
      auth.staffLogin({
        email: 'employee.api@example.test',
        password: 'EmployeePassword2026!',
      }),
    ).rejects.toMatchObject({ status: 403 });
    await expect(service.lock(admin, admin.userId, true)).rejects.toMatchObject(
      { status: 400 },
    );
    await service.lock(admin, accountId, false);
    await service.resetPassword(admin, accountId, 'ResetPassword2026!');
    await expect(
      auth.staffLogin({
        email: 'employee.api@example.test',
        password: 'EmployeePassword2026!',
      }),
    ).rejects.toMatchObject({ status: 401 });
    const fresh = await auth.staffLogin({
      email: 'employee.api@example.test',
      password: 'ResetPassword2026!',
    });
    const guard = new AuthGuard(new Reflector(), db);
    const context = (token: string) =>
      ({
        getHandler: () => function route() {},
        getClass: () => class Controller {},
        switchToHttp: () => ({
          getRequest: () => ({ headers: { authorization: `Bearer ${token}` } }),
        }),
      }) as unknown as ExecutionContext;
    await expect(
      guard.canActivate(context(oldLogin.accessToken)),
    ).rejects.toMatchObject({ status: 401 });
    await expect(guard.canActivate(context(fresh.accessToken))).resolves.toBe(
      true,
    );
    const snapshot = await service.snapshot(admin);
    expect(
      snapshot.auditLogs.some((l) => l.action === 'account.reset-password'),
    ).toBe(true);
    expect(JSON.stringify(snapshot.auditLogs)).not.toContain(
      'ResetPassword2026!',
    );
  });
  it('deletes only an unused custom role and preserves the audit record', async () => {
    const created = await service.saveRole(admin, {
      code: 'unused_role',
      name: 'Unused',
      permissionIds: [readPermission],
    });
    await service.removeRole(admin, created.id);
    expect(await db.getRepository(E.role).countBy({ id: created.id })).toBe(0);
    expect(
      await db.getRepository(E.rolePermission).countBy({ roleId: created.id }),
    ).toBe(0);
    expect(
      await db
        .getRepository(E.auditLog)
        .countBy({ entityId: created.id, action: 'role.delete' }),
    ).toBe(1);
  });
  it('rejects a profile without email and provisions an account when a legacy profile gets an email', async () => {
    const fields = {
      ...dto(),
      code: 'PROFILE-ONLY',
      type: 'KINH_DOANH',
      email: undefined as unknown as string,
      password: undefined,
      roleIds: [],
    };
    await expect(service.saveEmployee(admin, fields)).rejects.toMatchObject({
      status: 400,
    });
    expect(
      await db.getRepository(E.staff).countBy({ code: 'PROFILE-ONLY' }),
    ).toBe(0);
    // Hồ sơ cũ được tạo trước khi email bắt buộc: chưa có tài khoản.
    const legacy = await db.getRepository(E.staff).save(
      db.getRepository(E.staff).create({
        code: 'PROFILE-ONLY',
        branchId,
        name: 'Legacy Profile',
        type: 'KINH_DOANH',
        status: 'active',
        createdBy: admin.userId,
      }),
    );
    const created = { id: legacy.id };
    await expect(
      service.saveEmployee(
        admin,
        { ...fields, name: 'Updated Profile' },
        created.id,
      ),
    ).rejects.toMatchObject({ status: 400 });
    expect(
      await db.getRepository(E.userAccount).countBy({ staffId: created.id }),
    ).toBe(0);
    const linked = await service.saveEmployee(
      admin,
      { ...fields, email: ' Auto.Employee@Example.test ' },
      created.id,
    );
    expect(linked.accountId).toBeTruthy();
    expect(linked.credentials?.email).toBe('auto.employee@example.test');
    const account = await db
      .getRepository(E.userAccount)
      .createQueryBuilder('a')
      .addSelect('a.passwordHash')
      .where('a.id = :id', { id: linked.accountId })
      .getOneOrFail();
    expect(
      await compare(linked.credentials!.password, account.passwordHash),
    ).toBe(true);
    const snapshot = await service.snapshot(admin);
    expect(JSON.stringify(snapshot)).not.toContain(
      linked.credentials!.password,
    );
  });
  it('soft deletes employees, disables their accounts and blocks self deletion', async () => {
    const created = await service.saveEmployee(admin, {
      ...dto(),
      code: 'DELETE-ME',
      type: 'KINH_DOANH',
      email: 'delete.me@example.test',
      roleIds: [],
    });
    await service.removeEmployee(admin, created.id);
    const staff = await db
      .getRepository(E.staff)
      .findOneByOrFail({ id: created.id });
    expect(staff.deletedAt).toBeTruthy();
    const account = await db
      .getRepository(E.userAccount)
      .findOneByOrFail({ id: created.accountId! });
    expect(account.status).toBe(UserStatus.INACTIVE);
    expect(account.lockedAt).toBeTruthy();
    expect(Number(account.tokenVersion)).toBe(1);
    expect(
      (await service.snapshot(admin)).staff.some(
        (row) => row.id === created.id,
      ),
    ).toBe(false);
    await expect(
      service.removeEmployee(admin, created.id),
    ).rejects.toMatchObject({ status: 404 });
    const own = await db
      .getRepository(E.userAccount)
      .findOneByOrFail({ id: admin.userId });
    await expect(
      service.removeEmployee(admin, own.staffId!),
    ).rejects.toMatchObject({ status: 400 });
    expect(
      await db
        .getRepository(E.auditLog)
        .countBy({ entityId: created.id, action: 'staff.delete' }),
    ).toBe(1);
  });
});
