import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { DataSource } from 'typeorm';
import * as jwt from 'jsonwebtoken';
import { AuthGuard } from './auth.guard';
import { UserType } from '../enum/user-type.enum';
import { StaffEntity } from 'src/modules/staff/staff.entity';
import { BranchEntity } from 'src/modules/branch/branch.entity';
import { UserAccountEntity } from 'src/modules/user-account/user-account.entity';
import { UserRoleEntity } from 'src/modules/user-role/user-role.entity';
import { StudentEntity } from 'src/modules/student/student.entity';

describe('AuthGuard token lifecycle', () => {
  const previousSecret = process.env.JWT_SECRET;
  const secret = 'guard-lifecycle-tests';
  const findOneBy = jest.fn<
    Promise<{
      id?: string;
      status: string;
      tokenVersion: number;
      lockedAt?: Date | null;
    } | null>,
    unknown[]
  >();
  const reflector = new Reflector();
  let guard: AuthGuard;
  const token = (version?: number, expiresIn = 600) =>
    jwt.sign(
      {
        userId: 'user-1',
        userType: UserType.STUDENT,
        ...(version === undefined ? {} : { tokenVersion: version }),
      },
      secret,
      { expiresIn },
    );
  const context = (accessToken: string) =>
    ({
      getHandler: () => function route() {},
      getClass: () => class Controller {},
      switchToHttp: () => ({
        getRequest: () => ({
          headers: { authorization: `Bearer ${accessToken}` },
        }),
      }),
    }) as unknown as ExecutionContext;
  beforeEach(() => {
    process.env.JWT_SECRET = secret;
    findOneBy.mockReset().mockResolvedValue({
      id: 'user-1',
      status: 'ACTIVE',
      tokenVersion: 0,
      lockedAt: null,
    });
    guard = new AuthGuard(reflector, {
      getRepository: (entity) =>
        entity === StudentEntity
          ? {
              findOneBy: () =>
                Promise.resolve({
                  id: 'student-1',
                  branchId: '11111111-1111-4111-8111-111111111111',
                  status: 'active',
                }),
            }
          : entity === BranchEntity
            ? {
                findOneBy: () =>
                  Promise.resolve({
                    id: '11111111-1111-4111-8111-111111111111',
                    status: 'active',
                  }),
              }
            : {
                findOneBy: async (...args: unknown[]) => {
                  const row = await findOneBy(...args);
                  return row
                    ? { id: 'user-1', studentId: 'student-1', ...row }
                    : row;
                },
              },
    } as unknown as DataSource);
  });
  afterAll(() => {
    if (previousSecret === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previousSecret;
  });
  it('accepts legacy tokens at version zero and current tokens', async () => {
    await expect(guard.canActivate(context(token()))).resolves.toBe(true);
    await expect(guard.canActivate(context(token(0)))).resolves.toBe(true);
  });
  it('rejects all previous versions immediately and accepts only the latest one', async () => {
    findOneBy.mockResolvedValue({ status: 'ACTIVE', tokenVersion: 1 });
    await expect(guard.canActivate(context(token()))).rejects.toMatchObject({
      status: 401,
    });
    await expect(guard.canActivate(context(token(0)))).rejects.toMatchObject({
      status: 401,
    });
    await expect(guard.canActivate(context(token(1)))).resolves.toBe(true);
  });
  it('rejects an expired token before querying the database', async () => {
    await expect(
      guard.canActivate(context(token(0, -1))),
    ).rejects.toMatchObject({ status: 401 });
    expect(findOneBy).not.toHaveBeenCalled();
  });
  it.each([
    null,
    { status: 'INACTIVE', tokenVersion: 0 },
    { status: 'ACTIVE', tokenVersion: 0, lockedAt: new Date() },
  ])('rejects a missing, disabled or locked account', async (account) => {
    findOneBy.mockResolvedValue(account);
    await expect(guard.canActivate(context(token(0)))).rejects.toMatchObject({
      status: 401,
    });
  });
  it('does not misreport database outages as an expired login', async () => {
    const error = new Error('database unavailable');
    findOneBy.mockRejectedValue(error);
    await expect(guard.canActivate(context(token(0)))).rejects.toBe(error);
  });
  it('fails closed when the server secret is absent', async () => {
    const signed = token(0);
    delete process.env.JWT_SECRET;
    await expect(guard.canActivate(context(signed))).rejects.toMatchObject({
      status: 401,
    });
  });
});

describe('Administrator branch identity', () => {
  const secret = 'isolated-admin-identity';
  const branchId = '11111111-1111-4111-8111-111111111111';
  const previous = process.env.JWT_SECRET;
  beforeAll(() => {
    process.env.JWT_SECRET = secret;
  });
  afterAll(() => {
    if (previous === undefined) delete process.env.JWT_SECRET;
    else process.env.JWT_SECRET = previous;
  });
  function setup(type = 'ADMIN', role = 'branch_admin') {
    const account = {
      id: 'user-1',
      staffId: 'staff-1',
      status: 'ACTIVE',
      lockedAt: null,
      tokenVersion: 0,
    };
    const staff = {
      id: 'staff-1',
      type,
      branchId,
      status: 'active',
      deletedAt: null,
    };
    const branches = { id: branchId, status: 'active' };
    const repos = new Map<unknown, unknown>([
      [UserAccountEntity, { findOneBy: () => Promise.resolve(account) }],
      [StaffEntity, { findOneBy: () => Promise.resolve(staff) }],
      [BranchEntity, { findOneBy: () => Promise.resolve(branches) }],
      [
        UserRoleEntity,
        { find: () => Promise.resolve([{ role: { code: role } }]) },
      ],
    ]);
    const guard = new AuthGuard(new Reflector(), {
      getRepository: (t) => repos.get(t),
    } as unknown as DataSource);
    const request: {
      headers: { authorization?: string };
      user?: { branchId?: string };
    } = { headers: {} };
    const context = (userType: UserType, claimed?: string) => {
      request.headers.authorization =
        'Bearer ' +
        jwt.sign({ userId: account.id, userType, branchId: claimed }, secret);
      return {
        getHandler: () => function route() {},
        getClass: () => class Controller {},
        switchToHttp: () => ({ getRequest: () => request }),
      } as unknown as ExecutionContext;
    };
    return { guard, context, request, staff };
  }
  it('derives branch from current DB staff even for a legacy token without branchId', async () => {
    const { guard, context, request } = setup();
    await guard.canActivate(context(UserType.ADMIN));
    expect(request.user?.branchId).toBe(branchId);
  });
  it('rejects a token retaining an old/foreign branch', async () => {
    const { guard, context } = setup();
    await expect(
      guard.canActivate(
        context(UserType.ADMIN, '22222222-2222-4222-8222-222222222222'),
      ),
    ).rejects.toMatchObject({ status: 401 });
  });
  it('does not accept SUPER_ADMIN claims for an ordinary ADMIN even with legacy super_admin role', async () => {
    const { guard, context } = setup('ADMIN', 'super_admin');
    await expect(
      guard.canActivate(context(UserType.SUPER_ADMIN, branchId)),
    ).rejects.toMatchObject({ status: 401 });
  });
  it('requires both explicit system staff type and the protected system role', async () => {
    const missing = setup('SUPER_ADMIN', 'branch_admin');
    await expect(
      missing.guard.canActivate(
        missing.context(UserType.SUPER_ADMIN, branchId),
      ),
    ).rejects.toMatchObject({ status: 401 });
    const valid = setup('SUPER_ADMIN', 'super_admin');
    await expect(
      valid.guard.canActivate(valid.context(UserType.SUPER_ADMIN, branchId)),
    ).resolves.toBe(true);
  });
});
