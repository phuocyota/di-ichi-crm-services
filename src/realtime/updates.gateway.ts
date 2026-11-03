import { OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import {
  ConnectedSocket,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { Subscription } from 'rxjs';
import { AuthGuard } from 'src/common/guard/auth.guard';
import { Public } from 'src/common/decorator/public.decorator';
import { UserType } from 'src/common/enum/user-type.enum';
import { RealtimeEvents } from './realtime-events.service';

@Public()
@WebSocketGateway({
  namespace: '/updates',
  cors: { origin: true, credentials: true },
})
export class UpdatesGateway
  implements
    OnGatewayConnection,
    OnGatewayDisconnect,
    OnModuleInit,
    OnModuleDestroy
{
  @WebSocketServer() server!: Server;
  private readonly subscription = new Subscription();
  private readonly timers = new Map<string, ReturnType<typeof setTimeout>>();
  constructor(
    private readonly auth: AuthGuard,
    private readonly events: RealtimeEvents,
  ) {}
  onModuleInit() {
    this.subscription.add(
      this.events.resources.subscribe(({ resource, branchId, userId }) => {
        // Every worker receives this DB event already. Broadcast locally once.
        const room = userId
          ? `updates:user:${userId}`
          : `updates:branch:${branchId}`;
        this.server?.local.to(room).emit('resources:changed', { resource });
        if (!userId)
          this.server?.local
            .to('updates:super-admin')
            .emit('resources:changed', { resource });
      }),
    );
    this.subscription.add(
      this.events.availability.subscribe((ready) =>
        this.server?.local.emit('updates:status', { ready }),
      ),
    );
  }
  private async authenticate(client: Socket) {
    const token: unknown = client.handshake.auth?.token;
    if (typeof token !== 'string') throw new Error();
    const user = await this.auth.authenticateToken(token);
    if (!user.branchId || !user.exp || user.exp * 1000 <= Date.now())
      throw new Error();
    return user;
  }
  async handleConnection(client: Socket) {
    try {
      const user = await this.authenticate(client);
      if (!client.connected) return;
      const timer = setTimeout(
        () => client.disconnect(true),
        Math.min(user.exp! * 1000 - Date.now(), 2147483647),
      );
      timer.unref?.();
      this.timers.set(client.id, timer);
    } catch {
      client.disconnect(true);
    }
  }
  @SubscribeMessage('updates:watch')
  async watch(@ConnectedSocket() client: Socket) {
    try {
      const user = await this.authenticate(client);
      await client.join(`updates:user:${user.userId}`);
      await client.join(
        user.userType === UserType.SUPER_ADMIN
          ? 'updates:super-admin'
          : `updates:branch:${user.branchId}`,
      );
      return { ok: true, ready: this.events.ready };
    } catch {
      client.disconnect(true);
      return { ok: false };
    }
  }
  handleDisconnect(client: Socket) {
    clearTimeout(this.timers.get(client.id));
    this.timers.delete(client.id);
  }
  onModuleDestroy() {
    this.subscription.unsubscribe();
    for (const timer of this.timers.values()) clearTimeout(timer);
    this.timers.clear();
  }
}
