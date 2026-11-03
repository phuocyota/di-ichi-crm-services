import { Subject } from 'rxjs';
import { DataSource } from 'typeorm';
import { Socket } from 'socket.io';
import { AuthGuard } from 'src/common/guard/auth.guard';
import { UserType } from 'src/common/enum/user-type.enum';
import { PortalRecordEntity } from './portal-record.entity';
import { ClassStaffEntity } from '../class-staff/class-staff.entity';
import { LessonProgressEvents } from './lesson-progress.events';
import { LessonProgressGateway } from './lesson-progress.gateway';

describe('Lesson progress authenticated rooms', () => {
  const planId = '11111111-1111-4111-8111-111111111111';
  const branchId = '22222222-2222-4222-8222-222222222222';
  const userId = '33333333-3333-4333-8333-333333333333';
  function setup({
    assigned = true,
    owner = true,
    role = UserType.TEACHER,
  } = {}) {
    const events = {
      changes: new Subject(),
      availability: new Subject(),
      ready: true,
    } as LessonProgressEvents;
    const auth = {
      authenticateToken: jest
        .fn()
        .mockResolvedValue({
          userId,
          branchId,
          userType: role,
          exp: Math.floor(Date.now() / 1000) + 60,
        }),
    } as unknown as AuthGuard;
    const query = jest.fn();
    const manager = {
      query,
      getRepository: (entity: unknown) =>
        entity === PortalRecordEntity
          ? {
              findOneBy: jest
                .fn()
                .mockResolvedValue(
                  owner
                    ? {
                        classId: 'class',
                        scopeBranchId: branchId,
                        content: { plan: {} },
                      }
                    : null,
                ),
            }
          : entity === ClassStaffEntity
            ? { existsBy: jest.fn().mockResolvedValue(assigned) }
            : { findOneBy: jest.fn().mockResolvedValue({ staffId: 'staff' }) },
    };
    const db = {
      transaction: jest.fn((work) => work(manager)),
    } as unknown as DataSource;
    const gateway = new LessonProgressGateway(db, auth, events);
    const emit = jest.fn();
    const to = jest.fn(() => ({ emit }));
    gateway.server = { to, emit, local: { to, emit } } as never;
    const client = {
      id: 'socket-1',
      connected: true,
      handshake: { auth: { token: 'valid-test-token' } },
      rooms: new Set(['socket-1']),
      join: jest.fn(),
      leave: jest.fn(),
      disconnect: jest.fn(),
    } as unknown as Socket;
    return { events, auth, query, gateway, client, to, emit };
  }
  it('authorizes the owner and joins an isolated plan room under the correct DB branch', async () => {
    const { gateway, client, query, auth } = setup();
    expect(await gateway.watch(client, { planId })).toEqual({
      ok: true,
      ready: true,
      planId,
    });
    expect(auth.authenticateToken).toHaveBeenCalledWith('valid-test-token');
    expect(query).toHaveBeenCalledWith(
      "SELECT set_config('crm.branch_id', $1, true)",
      [branchId],
    );
    expect(client.join).toHaveBeenCalledWith(
      `lesson-progress:${userId}:${planId}`,
    );
  });
  it.each([{ assigned: false }, { owner: false }, { role: UserType.STUDENT }])(
    'rejects unauthorized watchers %j',
    async (options) => {
      const { gateway, client } = setup(options);
      expect((await gateway.watch(client, { planId })).ok).toBe(false);
      expect(client.join).not.toHaveBeenCalled();
    },
  );
  it('broadcasts invalidations only to that owner and plan, without student results', () => {
    const { gateway, events, to, emit } = setup();
    gateway.onModuleInit();
    events.changes.next({ ownerId: userId, planId });
    expect(to).toHaveBeenCalledWith(`lesson-progress:${userId}:${planId}`);
    expect(emit).toHaveBeenCalledWith('lesson-progress:changed', { planId });
    gateway.onModuleDestroy();
  });
  it('disconnects invalid tokens and expires a valid connection', async () => {
    jest.useFakeTimers();
    try {
      const { gateway, client, auth } = setup();
      await gateway.handleConnection(client);
      jest.advanceTimersByTime(60001);
      expect(client.disconnect).toHaveBeenCalledWith(true);
      gateway.handleDisconnect(client);
      (auth.authenticateToken as jest.Mock).mockRejectedValueOnce(
        new Error('revoked'),
      );
      await gateway.handleConnection(client);
      expect(client.disconnect).toHaveBeenCalledTimes(2);
      gateway.onModuleDestroy();
    } finally {
      jest.useRealTimers();
    }
  });
});
