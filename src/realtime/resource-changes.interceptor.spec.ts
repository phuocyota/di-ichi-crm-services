import { BranchTransactionService } from '../common/branch-scope/branch-transaction.service';
import { ExecutionContext } from '@nestjs/common';
import { lastValueFrom, of, throwError } from 'rxjs';
import { ResourceChangesInterceptor } from './resource-changes.interceptor';
import { RESOURCE_CHANGES_CHANNEL } from './realtime-events.service';
describe('Committed resource invalidations', () => {
  const branchId = '11111111-1111-4111-8111-111111111111',
    userId = '22222222-2222-4222-8222-222222222222';
  function setup(path = '/class-staff', method = 'POST') {
    const query = jest
      .fn<Promise<unknown[]>, [string, unknown[]]>()
      .mockResolvedValue([]);
    const notify = jest.fn((channel: string, payload: string) =>
      query('SELECT pg_notify($1, $2)', [channel, payload]),
    );
    const transactions = { hasActiveTransaction: true, notify };
    const interceptor = new ResourceChangesInterceptor(
      transactions as unknown as BranchTransactionService,
    );
    const context = {
      getType: () => 'http',
      switchToHttp: () => ({
        getRequest: () => ({ path, method, user: { branchId, userId } }),
      }),
    } as unknown as ExecutionContext;
    return { query, interceptor, context, transactions, notify };
  }
  it('publishes only resource/branch metadata inside the write handler transaction', async () => {
    const { query, interceptor, context, notify } = setup();
    const value = { id: 'private-student-id', name: 'private-name' };
    expect(
      await lastValueFrom(
        interceptor.intercept(context, { handle: () => of(value) }),
      ),
    ).toBe(value);
    expect(notify).toHaveBeenCalledWith(
      RESOURCE_CHANGES_CHANNEL,
      expect.any(String),
    );
    expect(query).toHaveBeenCalledWith('SELECT pg_notify($1, $2)', [
      RESOURCE_CHANGES_CHANNEL,
      JSON.stringify({ resource: 'class-staff', branchId }),
    ]);
  });
  it('does not publish for an unsuccessful mutation', async () => {
    const { query, interceptor, context } = setup();
    await expect(
      lastValueFrom(
        interceptor.intercept(context, {
          handle: () => throwError(() => new Error('write failed')),
        }),
      ),
    ).rejects.toThrow('write failed');
    expect(query).not.toHaveBeenCalled();
  });
  it.each(['/potential-candidates', '/appointments'])(
    'publishes changes from the admission workflows: %s',
    async (path) => {
      const { query, interceptor, context } = setup(path);
      await lastValueFrom(
        interceptor.intercept(context, { handle: () => of({}) }),
      );
      expect(JSON.parse(query.mock.calls[0][1][1] as string)).toEqual({
        resource: path.slice(1),
        branchId,
      });
    },
  );
  it.each([
    ['/class', 'GET'],
    ['/auth/login', 'POST'],
    ['/portal/class-lesson-plans/id/answers', 'POST'],
    ['/portal/elearning/id/visit', 'POST'],
  ])(
    'skips reads, authentication and targeted high-frequency progress: %s',
    async (path, method) => {
      const { query, interceptor, context } = setup(path, method);
      await lastValueFrom(
        interceptor.intercept(context, { handle: () => of({}) }),
      );
      expect(query).not.toHaveBeenCalled();
    },
  );
  it('targets read/unread state changes to the current user across tabs', async () => {
    const { query, interceptor, context } = setup(
      '/workspace/notifications/id/read',
      'PATCH',
    );
    await lastValueFrom(
      interceptor.intercept(context, { handle: () => of({}) }),
    );
    expect(JSON.parse(query.mock.calls[0][1][1] as string)).toEqual({
      resource: 'workspace',
      branchId,
      userId,
    });
  });
});

// Sau commit, mọi lỗi delivery đều không được đổi response đã thành công.
it.each(['readiness false', 'pool exhausted', 'lock timeout'])(
  'R5-MIN-02 best-effort notification: %s',
  async (message) => {
    const notify = jest.fn().mockRejectedValue(new Error(message));
    const interceptor = new ResourceChangesInterceptor({
      hasActiveTransaction: false,
      notify,
    } as unknown as BranchTransactionService);
    const context = {
      getType: () => 'http',
      switchToHttp: () => ({
        getRequest: () => ({
          method: 'POST',
          path: '/schedule/id/livekit/join',
          user: { branchId: 'branch' },
        }),
      }),
    } as unknown as ExecutionContext;
    const value = { token: 'committed' };
    expect(
      await lastValueFrom(
        interceptor.intercept(context, { handle: () => of(value) }),
      ),
    ).toBe(value);
  },
);
it('R5-MIN-02 transactional notification failure must propagate for rollback', async () => {
  const interceptor = new ResourceChangesInterceptor({
    hasActiveTransaction: true,
    notify: jest.fn().mockRejectedValue(new Error('notify failed')),
  } as unknown as BranchTransactionService);
  const context = {
    getType: () => 'http',
    switchToHttp: () => ({
      getRequest: () => ({
        method: 'POST',
        path: '/schedule',
        user: { branchId: 'branch' },
      }),
    }),
  } as unknown as ExecutionContext;
  await expect(
    lastValueFrom(interceptor.intercept(context, { handle: () => of({}) })),
  ).rejects.toThrow('notify failed');
});
