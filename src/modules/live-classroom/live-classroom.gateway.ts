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

type AuthenticatedSocket = Socket & {
  data: {
    user?: JwtPayload;
    schedules?: string[];
  };
};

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
    const rawToken =
      client.handshake.auth?.token ??
      client.handshake.headers.authorization?.replace(/^Bearer\s+/i, '');
    const secret = process.env.JWT_SECRET;
    if (!rawToken || !secret) return client.disconnect(true);
    try {
      const payload = jwt.verify(String(rawToken), secret) as JwtPayload;
      if (!payload.userId || !payload.userType) throw new Error('Invalid JWT');
      client.data.user = payload;
      client.data.schedules = [];
    } catch {
      client.disconnect(true);
    }
  }

  handleDisconnect(client: AuthenticatedSocket) {
    for (const scheduleId of client.data.schedules ?? []) {
      client
        .to(this.service.socketRoom(scheduleId))
        .emit('classroom:participant-left', {
          scheduleId,
          userId: client.data.user?.userId,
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
    if (!client.data.schedules?.includes(scheduleId)) {
      client.data.schedules = [...(client.data.schedules ?? []), scheduleId];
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

  private requireUser(client: AuthenticatedSocket) {
    if (!client.data.user) throw new WsException('Chưa xác thực');
    return client.data.user;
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
}
