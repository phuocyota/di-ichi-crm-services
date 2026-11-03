import { OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { isUUID } from 'class-validator';
import { Server, Socket } from 'socket.io';
import { Subscription } from 'rxjs';
import { DataSource } from 'typeorm';
import { AuthGuard } from 'src/common/guard/auth.guard';
import { UserType } from 'src/common/enum/user-type.enum';
import { PortalRecordEntity } from './portal-record.entity';
import { ClassStaffEntity } from '../class-staff/class-staff.entity';
import { UserAccountEntity } from '../user-account/user-account.entity';
import { LessonProgressEvents } from './lesson-progress.events';
import { Public } from 'src/common/decorator/public.decorator';

// Authentication is performed for both connection and watch, using the same
// account/token checks as HTTP. HTTP global guards must not inspect Socket headers.
@Public()
@WebSocketGateway({
  namespace: '/lesson-progress',
  cors: { origin: true, credentials: true },
})
export class LessonProgressGateway
  implements
    OnGatewayConnection,
    OnGatewayDisconnect,
    OnModuleInit,
    OnModuleDestroy
{
  @WebSocketServer() server!: Server;
  private readonly subscriptions = new Subscription();
  private readonly expiry = new Map<string, ReturnType<typeof setTimeout>>();
  constructor(
    private readonly db: DataSource,
    private readonly auth: AuthGuard,
    private readonly events: LessonProgressEvents,
  ) {}

  onModuleInit() {
    this.subscriptions.add(
      this.events.changes.subscribe(({ planId, ownerId }) => {
        this.server
          ?.local.to(this.room(ownerId, planId))
          .emit('lesson-progress:changed', { planId });
      }),
    );
    this.subscriptions.add(
      this.events.availability.subscribe((ready) => {
        this.server?.local.emit('lesson-progress:status', { ready });
      }),
    );
  }
  onModuleDestroy() {
    this.subscriptions.unsubscribe();
    for (const timer of this.expiry.values()) clearTimeout(timer);
    this.expiry.clear();
  }
  async handleConnection(client: Socket) {
    try {
      const user = await this.authenticate(client);
      if (!client.connected) return;
      const ms = (user.exp || 0) * 1000 - Date.now();
      if (ms <= 0) throw new Error();
      const timer = setTimeout(
        () => client.disconnect(true),
        Math.min(ms, 2147483647),
      );
      timer.unref?.();
      this.expiry.set(client.id, timer);
    } catch {
      client.disconnect(true);
    }
  }
  handleDisconnect(client: Socket) {
    clearTimeout(this.expiry.get(client.id));
    this.expiry.delete(client.id);
  }
  private room(ownerId: string, planId: string) {
    return `lesson-progress:${ownerId}:${planId}`;
  }
  private async authenticate(client: Socket) {
    const token: unknown = client.handshake.auth?.token;
    if (typeof token !== 'string') throw new Error();
    const user = await this.auth.authenticateToken(token);
    if (user.userType !== UserType.TEACHER || !user.branchId) throw new Error();
    return user;
  }
  @SubscribeMessage('lesson-progress:watch')
  async watch(
    @ConnectedSocket() client: Socket,
    @MessageBody() payload: { planId?: string },
  ) {
    try {
      if (!isUUID(payload?.planId)) throw new Error();
      const planId = payload.planId!;
      const user = await this.authenticate(client);
      await this.db.transaction(async (manager) => {
        await manager.query("SELECT set_config('crm.branch_id', $1, true)", [
          user.branchId,
        ]);
        const account = await manager
          .getRepository(UserAccountEntity)
          .findOneBy({ id: user.userId });
        const plan = await manager
          .getRepository(PortalRecordEntity)
          .findOneBy({
            id: planId,
            kind: 'teacher-plan',
            ownerId: user.userId,
          });
        if (
          !plan?.classId ||
          plan.scopeBranchId !== user.branchId ||
          plan.content.plan?.editorMode === 'elearning' ||
          !account?.staffId ||
          !(await manager
            .getRepository(ClassStaffEntity)
            .existsBy({ classId: plan.classId, staffId: account.staffId }))
        )
          throw new Error();
      });
      // A progress screen watches one plan at a time.
      for (const room of client.rooms)
        if (room.startsWith('lesson-progress:')) await client.leave(room);
      await client.join(this.room(user.userId, planId));
      return { ok: true, ready: this.events.ready, planId };
    } catch {
      return {
        ok: false,
        message:
          'Không có quyền theo dõi giáo án hoặc phiên đăng nhập đã hết hạn',
      };
    }
  }
}
