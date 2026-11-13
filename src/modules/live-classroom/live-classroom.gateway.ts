import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
  WsException,
} from '@nestjs/websockets';
import { OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { AuthGuard } from 'src/common/guard/auth.guard';
import { Public } from 'src/common/decorator/public.decorator';
import { BranchTransactionService } from 'src/common/branch-scope/branch-transaction.service';
import { RealtimeEvents } from 'src/realtime/realtime-events.service';
import { Subscription } from 'rxjs';
import { Server, Socket } from 'socket.io';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { LiveClassroomService } from './live-classroom.service';

interface ClassroomSocketData {
  user?: JwtPayload;
  schedules?: string[];
  watched?: string[];
}

type AuthenticatedSocket = Socket;

interface ScheduleEvent<T = unknown> {
  scheduleId: string;
  data?: T;
}

@Public()
@WebSocketGateway({
  namespace: '/classroom',
  cors: { origin: true, credentials: true },
})
export class LiveClassroomGateway
  implements
    OnGatewayConnection,
    OnGatewayDisconnect,
    OnModuleInit,
    OnModuleDestroy
{
  @WebSocketServer()
  server!: Server;

  private readonly subscriptions = new Subscription();
  private readonly expiry = new Map<string, ReturnType<typeof setTimeout>>();
  constructor(
    private readonly service: LiveClassroomService,
    private readonly auth: AuthGuard,
    private readonly transactions: BranchTransactionService,
    private readonly events: RealtimeEvents,
  ) {}

  onModuleInit() {
    this.subscriptions.add(
      this.events.availability.subscribe((ready) => {
        this.service.setOnlineAccessCacheReady(ready);
        this.server?.local.emit('classroom:transport-status', { ready });
      }),
    );
    this.subscriptions.add(
      this.events.classroom.subscribe(({ event, ...data }) => {
        this.service.invalidateOnlineAccess(data.scheduleId);
        this.server?.local
          .to(this.service.socketRoom(data.scheduleId))
          .emit(event, data);
      }),
    );
  }
  onModuleDestroy() {
    this.subscriptions.unsubscribe();
    for (const timer of this.expiry.values()) clearTimeout(timer);
    this.expiry.clear();
  }
  async handleConnection(client: AuthenticatedSocket) {
    try {
      const token: unknown = client.handshake.auth?.token;
      if (typeof token !== 'string') throw new Error();
      const user = await this.auth.authenticateToken(token);
      if (
        !['TEACHER', 'STUDENT'].includes(user.userType) ||
        !user.branchId ||
        !user.exp ||
        user.exp * 1000 <= Date.now()
      )
        throw new Error();
      if (!client.connected) return;
      const data = this.socketData(client);
      data.user = user;
      data.schedules = [];
      const timer = setTimeout(
        () => client.disconnect(true),
        Math.min(user.exp * 1000 - Date.now(), 2147483647),
      );
      timer.unref?.();
      this.expiry.set(client.id, timer);
    } catch {
      client.disconnect(true);
    }
  }

  handleDisconnect(client: AuthenticatedSocket) {
    clearTimeout(this.expiry.get(client.id));
    this.expiry.delete(client.id);
    const data = this.socketData(client);
    for (const scheduleId of data.schedules ?? []) {
      client
        .to(this.service.socketRoom(scheduleId))
        .emit('classroom:participant-left', {
          scheduleId,
          userId: data.user?.userId,
        });
    }
  }

  @SubscribeMessage('classroom:join')
  async joinRoom(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() payload: { scheduleId?: string },
  ) {
    const user = await this.requireUser(client);
    const scheduleId = this.requireScheduleId(payload?.scheduleId);
    const { actor } = await this.safeAuthorize(scheduleId, user);
    await client.join(this.service.socketRoom(scheduleId));
    const data = this.socketData(client);
    if (!data.schedules?.includes(scheduleId)) {
      data.schedules = [...(data.schedules ?? []), scheduleId];
    }
    const participant = {
      scheduleId,
      userId: actor.userId,
      studentId: actor.studentId,
      staffId: actor.staffId,
      role: actor.role,
      displayName: actor.displayName,
    };
    client
      .to(this.service.socketRoom(scheduleId))
      .emit('classroom:participant-joined', participant);
    const permissions = await this.transactions.run(user.branchId!, () =>
      this.service.getPermissions(scheduleId, actor),
    );
    return { ...participant, permissions, realtimeReady: this.events.ready };
  }

  @SubscribeMessage('classroom:watch')
  async watchRooms(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() payload: { scheduleIds?: string[] },
  ) {
    const user = await this.requireUser(client);
    const scheduleIds = Array.isArray(payload?.scheduleIds)
      ? [...new Set(payload.scheduleIds)].slice(0, 100)
      : [];
    const data = this.socketData(client);
    for (const old of data.watched || [])
      if (!data.schedules?.includes(old))
        await client.leave(this.service.socketRoom(old));
    data.watched = [];
    const authorized: string[] = [];
    for (const value of scheduleIds) {
      const scheduleId = this.requireScheduleId(value);
      await this.safeAuthorizeAccess(scheduleId, user);
      await client.join(this.service.socketRoom(scheduleId));
      authorized.push(scheduleId);
    }
    data.watched = authorized;
    return {
      ok: true,
      scheduleIds: authorized,
      realtimeReady: this.events.ready,
    };
  }

  @SubscribeMessage('classroom:raise-hand')
  async raiseHand(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() payload: { scheduleId?: string; raised?: boolean },
  ) {
    const user = await this.requireUser(client);
    const scheduleId = this.requireScheduleId(payload?.scheduleId);
    const { actor } = await this.safeAuthorize(scheduleId, user);
    if (actor.role !== 'student')
      throw new WsException('Chỉ học sinh có thể giơ tay');
    const event = {
      scheduleId,
      userId: actor.userId,
      studentId: actor.studentId,
      displayName: actor.displayName,
      raised: payload.raised !== false,
    };
    this.server
      .to(this.service.socketRoom(scheduleId))
      .emit(
        event.raised ? 'classroom:raise-hand' : 'classroom:lower-hand',
        event,
      );
    return event;
  }

  @SubscribeMessage('lesson:present')
  async presentLesson(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() payload: ScheduleEvent,
  ) {
    const user = await this.requireUser(client);
    const scheduleId = this.requireScheduleId(payload?.scheduleId);
    try {
      const result = await this.transactions.run(user.branchId!, () =>
        this.service.validateLessonPresentation(
          scheduleId,
          user,
          payload?.data,
        ),
      );
      const event = { scheduleId, userId: user.userId, ...result };
      client
        .to(this.service.socketRoom(scheduleId))
        .emit('lesson:presentation', event);
      return { ok: true, ...event };
    } catch (error) {
      throw new WsException(
        error instanceof Error
          ? error.message
          : 'Không thể trình chiếu giáo án',
      );
    }
  }

  @SubscribeMessage('lesson:request')
  async requestLesson(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() payload: ScheduleEvent,
  ) {
    const user = await this.requireUser(client);
    const scheduleId = this.requireScheduleId(payload?.scheduleId);
    await this.safeAuthorize(scheduleId, user);
    client
      .to(this.service.socketRoom(scheduleId))
      .emit('lesson:request', { scheduleId });
    return { ok: true };
  }

  @SubscribeMessage('board:draw')
  draw(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() payload: ScheduleEvent,
  ) {
    return this.relayBoardEvent(client, 'board:draw', payload, false);
  }

  @SubscribeMessage('board:erase')
  erase(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() payload: ScheduleEvent,
  ) {
    return this.relayBoardEvent(client, 'board:erase', payload, false);
  }

  @SubscribeMessage('board:pointer')
  pointer(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() payload: ScheduleEvent,
  ) {
    return this.relayBoardEvent(client, 'board:pointer', payload, false);
  }

  @SubscribeMessage('board:clear')
  clear(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() payload: ScheduleEvent,
  ) {
    return this.relayBoardEvent(client, 'board:clear', payload, true);
  }

  @SubscribeMessage('board:page-change')
  pageChange(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() payload: ScheduleEvent,
  ) {
    return this.relayBoardEvent(client, 'board:page-change', payload, true);
  }

  @SubscribeMessage('board:snapshot')
  snapshot(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() payload: ScheduleEvent,
  ) {
    return this.relayBoardEvent(client, 'board:snapshot', payload, true);
  }

  @SubscribeMessage('board:snapshot-request')
  async snapshotRequest(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() payload: ScheduleEvent,
  ) {
    const user = await this.requireUser(client);
    const scheduleId = this.requireScheduleId(payload?.scheduleId);
    const { actor } = await this.safeAuthorize(scheduleId, user);
    const event = { scheduleId, userId: actor.userId };
    client
      .to(this.service.socketRoom(scheduleId))
      .emit('board:snapshot-request', event);
    return event;
  }

  async emitPermissionChanged(result: {
    scheduleId: string;
    identity: string;
    permissions: Record<string, boolean>;
  }) {
    await this.events.publishClassroom({
      event: 'classroom:permission-changed',
      ...result,
    });
  }
  async emitClassroomStarted(event: { scheduleId: string; startedAt: string }) {
    await this.events.publishClassroom({
      event: 'classroom:started',
      ...event,
    });
  }
  async emitParticipantKicked(event: { scheduleId: string; identity: string }) {
    await this.events.publishClassroom({
      event: 'classroom:participant-kicked',
      ...event,
    });
  }

  private async relayBoardEvent(
    client: AuthenticatedSocket,
    eventName: string,
    payload: ScheduleEvent,
    requiresControl: boolean,
  ) {
    const user = await this.requireUser(client);
    const scheduleId = this.requireScheduleId(payload?.scheduleId);
    const { actor } = await this.safeAuthorize(scheduleId, user);
    const permissions = await this.transactions.run(user.branchId!, () =>
      this.service.getPermissions(scheduleId, actor),
    );
    const allowed = requiresControl
      ? permissions.canControlBoard
      : permissions.canWriteBoard;
    if (!allowed) throw new WsException('Bạn không có quyền thao tác bảng');
    if (
      payload.data !== undefined &&
      JSON.stringify(payload.data).length > 750000
    )
      throw new WsException('Dữ liệu bảng vượt giới hạn');
    const event = {
      scheduleId,
      userId: actor.userId,
      data: payload.data,
    };
    client.to(this.service.socketRoom(scheduleId)).emit(eventName, event);
    return event;
  }

  private async requireUser(client: AuthenticatedSocket): Promise<JwtPayload> {
    const token: unknown = client.handshake.auth?.token;
    if (typeof token !== 'string') throw new WsException('Chưa xác thực');
    const user = await this.auth.authenticateToken(token);
    if (!['TEACHER', 'STUDENT'].includes(user.userType) || !user.branchId)
      throw new WsException('Không có quyền truy cập');
    if (!user || !user.exp || user.exp * 1000 <= Date.now())
      throw new WsException('Chưa xác thực hoặc phiên đã hết hạn');
    return user;
  }

  private requireScheduleId(value?: string) {
    if (
      !value ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        value,
      )
    ) {
      throw new WsException('scheduleId không hợp lệ');
    }
    return value;
  }

  private async safeAuthorize(scheduleId: string, user: JwtPayload) {
    try {
      return await this.transactions.run(user.branchId!, () =>
        this.service.authorizeRealtime(scheduleId, user),
      );
    } catch (error) {
      throw new WsException(
        error instanceof Error ? error.message : 'Không có quyền truy cập',
      );
    }
  }

  private async safeAuthorizeAccess(scheduleId: string, user: JwtPayload) {
    try {
      return await this.transactions.run(user.branchId!, () =>
        this.service.authorizeSchedule(scheduleId, user),
      );
    } catch (error) {
      throw new WsException(
        error instanceof Error ? error.message : 'Không có quyền truy cập',
      );
    }
  }

  private socketData(client: AuthenticatedSocket) {
    return client.data as ClassroomSocketData;
  }
}
