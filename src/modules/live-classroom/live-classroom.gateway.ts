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
import * as jwt from 'jsonwebtoken';
import { Server, Socket } from 'socket.io';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { LiveClassroomService } from './live-classroom.service';

interface ClassroomSocketData {
  user?: JwtPayload;
  schedules?: string[];
}

type AuthenticatedSocket = Socket;

interface ScheduleEvent<T = unknown> {
  scheduleId: string;
  data?: T;
}

@WebSocketGateway({
  namespace: '/classroom',
  cors: { origin: true, credentials: true },
})
export class LiveClassroomGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server!: Server;

  constructor(private readonly service: LiveClassroomService) {}

  handleConnection(client: AuthenticatedSocket) {
    const auth = client.handshake.auth as Record<string, unknown>;
    const headerAuthorization = client.handshake.headers.authorization;
    const rawToken =
      (typeof auth.token === 'string' ? auth.token : undefined) ??
      (typeof headerAuthorization === 'string'
        ? headerAuthorization.replace(/^Bearer\s+/i, '')
        : undefined);
    const secret = process.env.JWT_SECRET;
    if (!rawToken || !secret) return client.disconnect(true);
    try {
      const payload = jwt.verify(rawToken, secret) as JwtPayload;
      if (!payload.userId || !payload.userType) throw new Error('Invalid JWT');
      const data = this.socketData(client);
      data.user = payload;
      data.schedules = [];
    } catch {
      client.disconnect(true);
    }
  }

  handleDisconnect(client: AuthenticatedSocket) {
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
    const user = this.requireUser(client);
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
    return participant;
  }

  @SubscribeMessage('classroom:watch')
  async watchRooms(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() payload: { scheduleIds?: string[] },
  ) {
    const user = this.requireUser(client);
    const scheduleIds = Array.isArray(payload?.scheduleIds)
      ? [...new Set(payload.scheduleIds)].slice(0, 100)
      : [];
    const authorized: string[] = [];
    for (const value of scheduleIds) {
      const scheduleId = this.requireScheduleId(value);
      await this.safeAuthorizeAccess(scheduleId, user);
      await client.join(this.service.socketRoom(scheduleId));
      authorized.push(scheduleId);
    }
    return { scheduleIds: authorized };
  }

  @SubscribeMessage('classroom:raise-hand')
  async raiseHand(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() payload: { scheduleId?: string; raised?: boolean },
  ) {
    const user = this.requireUser(client);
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
    const user = this.requireUser(client);
    const scheduleId = this.requireScheduleId(payload?.scheduleId);
    const { actor } = await this.safeAuthorize(scheduleId, user);
    const event = { scheduleId, userId: actor.userId };
    client
      .to(this.service.socketRoom(scheduleId))
      .emit('board:snapshot-request', event);
    return event;
  }

  emitPermissionChanged(result: {
    scheduleId: string;
    identity: string;
    permissions: Record<string, boolean>;
  }) {
    this.server
      .to(this.service.socketRoom(result.scheduleId))
      .emit('classroom:permission-changed', result);
  }

  emitClassroomStarted(event: { scheduleId: string; startedAt: string }) {
    this.server
      .to(this.service.socketRoom(event.scheduleId))
      .emit('classroom:started', event);
  }

  private async relayBoardEvent(
    client: AuthenticatedSocket,
    eventName: string,
    payload: ScheduleEvent,
    requiresControl: boolean,
  ) {
    const user = this.requireUser(client);
    const scheduleId = this.requireScheduleId(payload?.scheduleId);
    const { actor } = await this.safeAuthorize(scheduleId, user);
    const permissions = await this.service.getPermissions(scheduleId, actor);
    const allowed = requiresControl
      ? permissions.canControlBoard
      : permissions.canWriteBoard;
    if (!allowed) throw new WsException('Bạn không có quyền thao tác bảng');
    const event = {
      scheduleId,
      userId: actor.userId,
      data: payload.data,
    };
    client.to(this.service.socketRoom(scheduleId)).emit(eventName, event);
    return event;
  }

  private requireUser(client: AuthenticatedSocket): JwtPayload {
    const user = this.socketData(client).user;
    if (!user) throw new WsException('Chưa xác thực');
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
      return await this.service.authorizeRealtime(scheduleId, user);
    } catch (error) {
      throw new WsException(
        error instanceof Error ? error.message : 'Không có quyền truy cập',
      );
    }
  }

  private async safeAuthorizeAccess(scheduleId: string, user: JwtPayload) {
    try {
      return await this.service.authorizeSchedule(scheduleId, user);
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
