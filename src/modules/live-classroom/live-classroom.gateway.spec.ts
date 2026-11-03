import { Subject } from 'rxjs';
import type { Socket } from 'socket.io';
import { UserType } from 'src/common/enum/user-type.enum';
import { AuthGuard } from 'src/common/guard/auth.guard';
import { BranchTransactionService } from 'src/common/branch-scope/branch-transaction.service';
import { RealtimeEvents } from 'src/realtime/realtime-events.service';
import { LiveClassroomGateway } from './live-classroom.gateway';
import { LiveClassroomService } from './live-classroom.service';

describe('LiveClassroomGateway', () => {
  const scheduleId = 'a3d40dd8-70e1-4bc5-a64f-6c514d9288dd';
  function setup() {
    const user = {
      userId: 'user-1',
      branchId: 'branch-1',
      userType: UserType.STUDENT,
      exp: Math.floor(Date.now() / 1000) + 60,
    };
    const permissions = { canWriteBoard: false, canControlBoard: false };
    const service = {
      authorizeSchedule: jest
        .fn()
        .mockResolvedValue({ actor: { role: 'student' } }),
      authorizeRealtime: jest
        .fn()
        .mockResolvedValue({ actor: { role: 'student' } }),
      getPermissions: jest.fn().mockResolvedValue(permissions),
      socketRoom: (id: string) => `schedule:${id}`,
    } as unknown as LiveClassroomService;
    const auth = {
      authenticateToken: jest.fn().mockResolvedValue(user),
    } as unknown as AuthGuard;
    const transactions = {
      run: jest.fn((_branch, work) => work()),
    } as unknown as BranchTransactionService;
    const events = {
      classroom: new Subject(),
      availability: new Subject(),
      ready: true,
      publishClassroom: jest.fn().mockResolvedValue(undefined),
    } as unknown as RealtimeEvents;
    const gateway = new LiveClassroomGateway(
      service,
      auth,
      transactions,
      events,
    );
    const emit = jest.fn();
    const to = jest.fn(() => ({ emit }));
    gateway.server = { to, local: { to } } as never;
    const client = {
      id: 'client',
      connected: true,
      data: { user },
      handshake: { auth: { token: 'test-token' } },
      rooms: new Set(),
      join: jest.fn(),
      leave: jest.fn(),
      to,
      disconnect: jest.fn(),
    } as unknown as Socket;
    return {
      gateway,
      service,
      client,
      auth,
      events,
      transactions,
      to,
      emit,
      permissions,
    };
  }
  it('watches only authorized schedules without participating in the roster', async () => {
    const { gateway, service, client, auth, transactions } = setup();
    expect(
      await gateway.watchRooms(client, {
        scheduleIds: [scheduleId, scheduleId],
      }),
    ).toEqual({ ok: true, scheduleIds: [scheduleId] });
    expect(auth.authenticateToken).toHaveBeenCalledWith('test-token');
    expect(transactions.run).toHaveBeenCalledWith(
      'branch-1',
      expect.any(Function),
    );
    expect(service.authorizeSchedule).toHaveBeenCalledTimes(1);
    expect(client.join).toHaveBeenCalledWith(`schedule:${scheduleId}`);
  });
  it('returns current permissions after a join or reconnect', async () => {
    const { gateway, client, permissions } = setup();
    expect(await gateway.joinRoom(client, { scheduleId })).toEqual(
      expect.objectContaining({ scheduleId, permissions }),
    );
  });
  it('queues classroom-started through PostgreSQL for delivery after commit', async () => {
    const { gateway, events, emit } = setup();
    const event = { scheduleId, startedAt: new Date().toISOString() };
    await gateway.emitClassroomStarted(event);
    expect(events.publishClassroom).toHaveBeenCalledWith({
      event: 'classroom:started',
      ...event,
    });
    expect(emit).not.toHaveBeenCalled();
  });
  it('delivers committed classroom events once per worker locally', () => {
    const { gateway, events, to, emit } = setup();
    gateway.onModuleInit();
    events.classroom.next({
      event: 'classroom:started',
      scheduleId,
      startedAt: 'now',
    });
    expect(to).toHaveBeenCalledWith(`schedule:${scheduleId}`);
    expect(emit).toHaveBeenCalledWith('classroom:started', {
      scheduleId,
      startedAt: 'now',
    });
    gateway.onModuleDestroy();
  });
  it('rejects revoked authentication on every interaction', async () => {
    const { gateway, client, auth } = setup();
    (auth.authenticateToken as jest.Mock).mockRejectedValue(
      new Error('revoked'),
    );
    await expect(
      gateway.watchRooms(client, { scheduleIds: [scheduleId] }),
    ).rejects.toThrow('revoked');
    expect(client.join).not.toHaveBeenCalled();
  });
  it('does not relay board writes without the current write permission', async () => {
    const { gateway, client, emit } = setup();
    await expect(
      gateway.draw(client, { scheduleId, data: { id: 'stroke' } }),
    ).rejects.toThrow('Bạn không có quyền');
    expect(emit).not.toHaveBeenCalled();
  });
});
