import type { ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { DataSource } from 'typeorm';
import * as jwt from 'jsonwebtoken';
import { AuthGuard } from './auth.guard';
import { UserType } from '../enum/user-type.enum';

describe('AuthGuard token lifecycle', () => {
  const previousSecret = process.env.JWT_SECRET;
  const secret = 'guard-lifecycle-tests';
  const findOneBy = jest.fn();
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
      getRepository: () => ({ findOneBy }),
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
