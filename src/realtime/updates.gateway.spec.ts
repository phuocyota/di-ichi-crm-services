import { Subject } from 'rxjs';
import { Socket } from 'socket.io';
import { AuthGuard } from 'src/common/guard/auth.guard';
import { UserType } from 'src/common/enum/user-type.enum';
import { RealtimeEvents } from './realtime-events.service';
import { UpdatesGateway } from './updates.gateway';
describe('Authenticated resource update channels', () => {
  function setup(role = UserType.TEACHER) {
    const auth = {
      authenticateToken: jest
        .fn()
        .mockResolvedValue({
          userId: 'user-1',
          branchId: 'branch-1',
          userType: role,
          exp: Math.floor(Date.now() / 1000) + 60,
        }),
    } as unknown as AuthGuard;
    const events = {
      resources: new Subject(),
      availability: new Subject(),
      ready: true,
    } as RealtimeEvents;
    const gateway = new UpdatesGateway(auth, events);
    const emit = jest.fn(),
      to = jest.fn(() => ({ emit }));
    gateway.server = { local: { to, emit } } as never;
    const client = {
      id: 'socket-1',
      handshake: { auth: { token: 'token' } },
      join: jest.fn(),
      disconnect: jest.fn(),
    } as unknown as Socket;
    return { auth, events, gateway, client, to, emit };
  }
  it('derives the branch and user from the verified token rather than a client payload', async () => {
    const { gateway, client } = setup();
    expect(await gateway.watch(client)).toEqual({ ok: true, ready: true });
    expect(client.join).toHaveBeenCalledWith('updates:branch:branch-1');
    expect(client.join).toHaveBeenCalledWith('updates:user:user-1');
    expect(client.join).not.toHaveBeenCalledWith('updates:super-admin');
  });
  it('joins the system-wide room only for a verified super admin', async () => {
    const { gateway, client } = setup(UserType.SUPER_ADMIN);
    await gateway.watch(client);
    expect(client.join).toHaveBeenCalledWith('updates:super-admin');
  });
  it('keeps individual notification read state out of other users and admin broadcasts', () => {
    const { gateway, events, to, emit } = setup();
    gateway.onModuleInit();
    events.resources.next({
      resource: 'notification',
      branchId: 'branch-1',
      userId: 'user-1',
    });
    expect(to).toHaveBeenCalledTimes(1);
    expect(to).toHaveBeenCalledWith('updates:user:user-1');
    expect(emit).toHaveBeenCalledWith('resources:changed', {
      resource: 'notification',
    });
    gateway.onModuleDestroy();
  });
  it('disconnects a revoked login rather than subscribing', async () => {
    const { gateway, client, auth } = setup();
    (auth.authenticateToken as jest.Mock).mockRejectedValue(
      new Error('revoked'),
    );
    expect(await gateway.watch(client)).toEqual({ ok: false });
    expect(client.join).not.toHaveBeenCalled();
    expect(client.disconnect).toHaveBeenCalledWith(true);
  });
});
