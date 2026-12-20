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
import { HttpException, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { AuthGuard } from 'src/common/guard/auth.guard';
import { Public } from 'src/common/decorator/public.decorator';
import { BranchTransactionService } from 'src/common/branch-scope/branch-transaction.service';
import { RealtimeEvents } from 'src/realtime/realtime-events.service';
import { Subscription } from 'rxjs';
import { Server, Socket } from 'socket.io';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { LiveClassroomService } from './live-classroom.service';
import type {
  ClassroomActor,
  ClassroomPermissions,
} from './live-classroom.types';
import { QueryFailedError, type EntityManager } from 'typeorm';
import {
  ClassroomLiveStateService,
  type LiveStateDraft,
} from './classroom-live-state.service';
import {
  applySettings,
  applyTimer,
  LiveStateError,
  moveToRoom,
  openBreakout,
  requestHelp,
  rollDice,
  spinWheel,
  validateBroadcast,
  visitRoom,
  type LiveState,
} from './classroom-live-state.logic';
import { onlineFlag } from './online-classroom-flags';
import type { ScheduleEntity } from '../schedule/schedule.entity';

/** Thời gian cache quyền bảng theo socket; chỉ dùng khi LISTEN khỏe. */
const BOARD_ACCESS_TTL_MS = 1000;
/** Khoảng cách tối thiểu giữa hai lệnh công cụ/chia nhóm của cùng một socket. */
const LIVE_COMMAND_INTERVAL_MS = 300;
/** Nét chú thích được gửi theo đoạn khi đang vẽ: tối đa số sự kiện mỗi giây của một socket. */
const ANNOTATION_STROKES_PER_SECOND = 15;
/** Socket.IO id do server sinh ra (base64url, 20 ký tự); chấp nhận rộng hơn một chút. */
const SOCKET_ID = /^[A-Za-z0-9_-]{8,64}$/;

/** write = canWriteBoard, control = canControlBoard, host = giáo viên phụ trách buổi học. */
type BoardAccessLevel = 'write' | 'control' | 'host';

type LiveFeature = 'tools' | 'breakout' | null;

interface LiveCommandContext {
  user: JwtPayload;
  scheduleId: string;
  schedule: ScheduleEntity;
  actor: ClassroomActor;
}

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
  private readonly boardAccess = new Map<
    string,
    {
      until: number;
      userId: string;
      permissions: ClassroomPermissions;
      isHost: boolean;
    }
  >();
  private readonly lastLiveCommand = new Map<string, number>();
  private readonly annotationRate = new Map<
    string,
    { windowStart: number; count: number }
  >();
  constructor(
    private readonly service: LiveClassroomService,
    private readonly auth: AuthGuard,
    private readonly transactions: BranchTransactionService,
    private readonly events: RealtimeEvents,
    private readonly liveState: ClassroomLiveStateService,
  ) {}

  onModuleInit() {
    this.subscriptions.add(
      this.events.availability.subscribe((ready) => {
        this.service.setOnlineAccessCacheReady(ready);
        this.boardAccess.clear();
        this.server?.local.emit('classroom:transport-status', { ready });
      }),
    );
    this.subscriptions.add(
      this.events.classroom.subscribe(({ event, ...data }) => {
        this.service.invalidateOnlineAccess(data.scheduleId);
        this.invalidateBoardAccess(data.scheduleId);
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
    this.boardAccess.clear();
    this.lastLiveCommand.clear();
    this.annotationRate.clear();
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
    this.lastLiveCommand.delete(client.id);
    this.annotationRate.delete(client.id);
    const data = this.socketData(client);
    for (const key of this.boardAccess.keys())
      if (key.endsWith(`:${client.id}`)) this.boardAccess.delete(key);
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
    // Phòng chỉ gồm người đang trong lớp (không gồm socket chỉ theo dõi lịch) và phòng riêng của socket
    // để chú thích không gửi tới người xem lịch và snapshot chỉ tới đúng người yêu cầu.
    await client.join(this.liveRoom(scheduleId));
    await client.join(this.peerRoom(scheduleId, client.id));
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
    const features = this.liveFeatures();
    const liveState =
      features.tools || features.breakout
        ? await this.transactions.run(user.branchId!, () =>
            this.liveState.get(scheduleId),
          )
        : null;
    return {
      ...participant,
      permissions,
      realtimeReady: this.events.ready,
      features,
      liveState,
      serverNow: new Date().toISOString(),
    };
  }

  @SubscribeMessage('live-state:get')
  async getLiveState(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() payload: { scheduleId?: string },
  ) {
    const user = await this.requireUser(client);
    const scheduleId = this.requireScheduleId(payload?.scheduleId);
    await this.safeAuthorize(scheduleId, user);
    return this.transactions.run(user.branchId!, () =>
      this.liveState.get(scheduleId),
    );
  }

  @SubscribeMessage('tool:timer')
  timer(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody()
    payload: { scheduleId?: string; action?: unknown; durationSec?: unknown },
  ) {
    return this.liveCommand(client, payload, 'tools', true, (ctx) =>
      this.mutateLive(ctx, (draft) => {
        draft.activity = applyTimer(
          draft.activity,
          payload,
          ctx.actor.userId,
          new Date(),
        );
      }),
    );
  }

  @SubscribeMessage('tool:dice')
  dice(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() payload: { scheduleId?: string; count?: unknown },
  ) {
    return this.liveCommand(client, payload, 'tools', true, (ctx) =>
      this.mutateLive(ctx, (draft) => {
        draft.activity = rollDice(
          payload.count,
          this.liveState.random,
          new Date(),
        );
      }),
    );
  }

  @SubscribeMessage('tool:wheel')
  wheel(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody()
    payload: {
      scheduleId?: string;
      includeOffline?: unknown;
      excludePicked?: unknown;
      reset?: unknown;
    },
  ) {
    return this.liveCommand(client, payload, 'tools', true, async (ctx) => {
      const roster = await this.loadRoster(ctx);
      const candidates = roster
        .filter((item) => payload.includeOffline === true || item.connected)
        .map(({ userId, displayName }) => ({ userId, displayName }));
      return this.mutateLive(ctx, (draft) => {
        draft.activity = spinWheel(
          draft.activity,
          candidates,
          payload,
          this.liveState.random,
          new Date(),
        );
      });
    });
  }

  @SubscribeMessage('tool:close')
  closeTool(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() payload: { scheduleId?: string },
  ) {
    return this.liveCommand(client, payload, 'tools', true, (ctx) =>
      this.mutateLive(ctx, (draft) => {
        draft.activity = null;
      }),
    );
  }

  @SubscribeMessage('classroom:settings')
  settings(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody()
    payload: { scheduleId?: string; studentEffectsAllowed?: unknown },
  ) {
    return this.liveCommand(client, payload, 'tools', true, (ctx) =>
      this.mutateLive(ctx, (draft) => {
        draft.settings = applySettings(draft.settings, payload);
      }),
    );
  }

  @SubscribeMessage('breakout:open')
  openBreakout(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody()
    payload: {
      scheduleId?: string;
      rooms?: unknown;
      mode?: unknown;
      assignments?: unknown;
      durationSec?: unknown;
    },
  ) {
    return this.liveCommand(client, payload, 'breakout', true, async (ctx) => {
      const roster = await this.loadRoster(ctx);
      return this.mutateLive(ctx, async (draft, m) => {
        if (await this.liveState.hasLiveRecording(m, ctx.scheduleId))
          throw new LiveStateError('Hãy dừng ghi hình trước khi chia nhóm');
        draft.breakout = openBreakout(
          draft.breakout,
          payload,
          roster.map((item) => item.userId),
          roster.filter((item) => item.connected).map((item) => item.userId),
          this.liveState.random,
          new Date(),
        );
      });
    });
  }

  @SubscribeMessage('breakout:move')
  moveBreakout(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody()
    payload: { scheduleId?: string; userId?: unknown; roomId?: unknown },
  ) {
    return this.liveCommand(client, payload, 'breakout', true, async (ctx) => {
      const roster = await this.loadRoster(ctx);
      return this.mutateLive(ctx, (draft) => {
        draft.breakout = moveToRoom(
          draft.breakout,
          payload.userId,
          payload.roomId ?? null,
          roster.map((item) => item.userId),
        );
      });
    });
  }

  @SubscribeMessage('breakout:visit')
  visitBreakout(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() payload: { scheduleId?: string; roomId?: unknown },
  ) {
    return this.liveCommand(client, payload, 'breakout', true, (ctx) =>
      this.mutateLive(ctx, (draft) => {
        draft.breakout = visitRoom(draft.breakout, payload.roomId ?? null);
      }),
    );
  }

  @SubscribeMessage('breakout:help')
  helpBreakout(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() payload: { scheduleId?: string },
  ) {
    return this.liveCommand(client, payload, 'breakout', false, (ctx) => {
      if (ctx.actor.role !== 'student')
        throw new WsException('Chỉ học sinh có thể gọi giáo viên');
      return this.mutateLive(ctx, (draft) => {
        draft.breakout = requestHelp(
          draft.breakout,
          ctx.actor.userId,
          new Date(),
        );
      });
    });
  }

  @SubscribeMessage('breakout:close')
  closeBreakout(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() payload: { scheduleId?: string },
  ) {
    return this.liveCommand(client, payload, 'breakout', true, (ctx) =>
      this.mutateLive(ctx, (draft) => {
        draft.breakout = null;
      }),
    );
  }

  @SubscribeMessage('breakout:broadcast')
  broadcastBreakout(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() payload: { scheduleId?: string; message?: unknown },
  ) {
    return this.liveCommand(client, payload, 'breakout', true, async (ctx) => {
      const message = validateBroadcast(payload.message);
      const state = await this.transactions.run(ctx.user.branchId!, () =>
        this.liveState.get(ctx.scheduleId),
      );
      if (!state.breakout) throw new LiveStateError('Lớp chưa chia nhóm');
      const event = {
        scheduleId: ctx.scheduleId,
        message,
        from: ctx.actor.displayName,
        at: new Date().toISOString(),
      };
      await this.events.publishClassroom({
        event: 'breakout:broadcast',
        ...event,
      });
      return event;
    });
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
    return this.relayBoardEvent(client, 'board:draw', payload, 'write');
  }

  @SubscribeMessage('board:erase')
  erase(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() payload: ScheduleEvent,
  ) {
    // Chỉ giáo viên được tẩy (kể cả học sinh có quyền điều khiển bảng).
    return this.relayBoardEvent(client, 'board:erase', payload, 'host');
  }

  @SubscribeMessage('board:pointer')
  pointer(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() payload: ScheduleEvent,
  ) {
    return this.relayBoardEvent(client, 'board:pointer', payload, 'write');
  }

  @SubscribeMessage('board:clear')
  clear(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() payload: ScheduleEvent,
  ) {
    return this.relayBoardEvent(client, 'board:clear', payload, 'control');
  }

  @SubscribeMessage('board:page-change')
  pageChange(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() payload: ScheduleEvent,
  ) {
    return this.relayBoardEvent(
      client,
      'board:page-change',
      payload,
      'control',
    );
  }

  @SubscribeMessage('board:snapshot')
  snapshot(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() payload: ScheduleEvent,
  ) {
    return this.relayBoardEvent(client, 'board:snapshot', payload, 'control');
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

  /** Nét chú thích trên màn hình chia sẻ, gửi lặp lại theo đoạn khi đang vẽ. */
  @SubscribeMessage('annotation:stroke')
  async annotationStroke(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() payload: ScheduleEvent,
  ) {
    const now = Date.now();
    const rate = this.annotationRate.get(client.id);
    if (!rate || now - rate.windowStart >= 1000)
      this.annotationRate.set(client.id, { windowStart: now, count: 1 });
    else if (++rate.count > ANNOTATION_STROKES_PER_SECOND)
      throw new WsException('Thao tác quá nhanh, vui lòng thử lại');
    return this.relayBoardEvent(client, 'annotation:stroke', payload, 'write', {
      live: true,
    });
  }

  @SubscribeMessage('annotation:erase')
  annotationErase(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() payload: ScheduleEvent,
  ) {
    return this.relayBoardEvent(client, 'annotation:erase', payload, 'host', {
      live: true,
    });
  }

  @SubscribeMessage('annotation:clear')
  annotationClear(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() payload: ScheduleEvent,
  ) {
    return this.relayBoardEvent(client, 'annotation:clear', payload, 'host', {
      live: true,
    });
  }

  @SubscribeMessage('annotation:snapshot')
  async annotationSnapshot(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() payload: ScheduleEvent & { to?: unknown },
  ) {
    // Snapshot có thể lớn: chỉ gửi cho socket đã yêu cầu, không phát cho cả lớp.
    if (typeof payload?.to !== 'string' || !SOCKET_ID.test(payload.to))
      throw new WsException('Người nhận snapshot không hợp lệ');
    return this.relayBoardEvent(
      client,
      'annotation:snapshot',
      payload,
      'host',
      {
        to: payload.to,
      },
    );
  }

  @SubscribeMessage('annotation:snapshot-request')
  async annotationSnapshotRequest(
    @ConnectedSocket() client: AuthenticatedSocket,
    @MessageBody() payload: ScheduleEvent,
  ) {
    const user = await this.requireUser(client);
    const scheduleId = this.requireScheduleId(payload?.scheduleId);
    const { actor } = await this.safeAuthorize(scheduleId, user);
    const event = { scheduleId, userId: actor.userId, requesterId: client.id };
    client
      .to(this.liveRoom(scheduleId))
      .emit('annotation:snapshot-request', event);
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
    level: BoardAccessLevel,
    target: { live?: boolean; to?: string } = {},
  ) {
    const scheduleId = this.requireScheduleId(payload?.scheduleId);
    const { userId, permissions, isHost } = await this.resolveBoardAccess(
      client,
      scheduleId,
    );
    const allowed =
      level === 'host'
        ? isHost
        : level === 'control'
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
      userId,
      data: payload.data,
    };
    const room = target.to
      ? this.peerRoom(scheduleId, target.to)
      : target.live
        ? this.liveRoom(scheduleId)
        : this.service.socketRoom(scheduleId);
    client.to(room).emit(eventName, event);
    return event;
  }

  private liveRoom(scheduleId: string) {
    return `${this.service.socketRoom(scheduleId)}:live`;
  }

  private peerRoom(scheduleId: string, socketId: string) {
    return `${this.service.socketRoom(scheduleId)}:peer:${socketId}`;
  }

  /**
   * Sự kiện bảng (nhất là con trỏ) đến dày đặc: cache xác thực + quyền theo socket trong thời gian ngắn.
   * Cache bị xóa khi có sự kiện lớp (đổi quyền, mời ra, kết thúc) hoặc khi mất LISTEN.
   */
  private async resolveBoardAccess(
    client: AuthenticatedSocket,
    scheduleId: string,
  ) {
    const key = `${scheduleId}:${client.id}`;
    const cached = this.boardAccess.get(key);
    if (cached && cached.until > Date.now()) return cached;
    this.boardAccess.delete(key);
    const user = await this.requireUser(client);
    const { schedule, actor } = await this.safeAuthorize(scheduleId, user);
    const permissions = await this.transactions.run(user.branchId!, () =>
      this.service.getPermissions(scheduleId, actor),
    );
    const access = {
      until: Date.now() + BOARD_ACCESS_TTL_MS,
      userId: actor.userId,
      permissions,
      isHost: actor.role === 'teacher' && schedule.teacherId === actor.staffId,
    };
    if (this.events.ready && client.connected) {
      if (this.boardAccess.size >= 10000) this.boardAccess.clear();
      this.boardAccess.set(key, access);
    }
    return access;
  }

  private liveFeatures() {
    return {
      tools: onlineFlag('ONLINE_CLASSROOM_TOOLS_ENABLED'),
      breakout: onlineFlag('ONLINE_BREAKOUT_ENABLED'),
    };
  }

  /**
   * Khung chung cho lệnh công cụ/chia nhóm: xác thực, giới hạn tần suất, cờ tính năng,
   * quyền lớp và (nếu cần) quyền giáo viên chính. Lỗi nghiệp vụ trả về WsException tiếng Việt.
   */
  private async liveCommand<T>(
    client: AuthenticatedSocket,
    payload: { scheduleId?: string } | undefined,
    feature: LiveFeature,
    hostOnly: boolean,
    work: (ctx: LiveCommandContext) => Promise<T>,
  ): Promise<T> {
    const user = await this.requireUser(client);
    const scheduleId = this.requireScheduleId(payload?.scheduleId);
    const now = Date.now();
    const last = this.lastLiveCommand.get(client.id) ?? 0;
    if (now - last < LIVE_COMMAND_INTERVAL_MS)
      throw new WsException('Thao tác quá nhanh, vui lòng thử lại');
    this.lastLiveCommand.set(client.id, now);
    if (feature && !this.liveFeatures()[feature])
      throw new WsException('Tính năng chưa được bật');
    const { schedule, actor } = await this.safeAuthorize(scheduleId, user);
    if (
      hostOnly &&
      (actor.role !== 'teacher' || schedule.teacherId !== actor.staffId)
    )
      throw new WsException('Chỉ giáo viên chính được điều khiển');
    try {
      return await work({ user, scheduleId, schedule, actor });
    } catch (error) {
      if (error instanceof WsException) throw error;
      if (error instanceof LiveStateError || error instanceof HttpException)
        throw new WsException(error.message);
      throw error;
    }
  }

  /** Danh sách học sinh của lớp (kèm trạng thái online) theo userId; không giữ khóa DB. */
  private async loadRoster(ctx: LiveCommandContext) {
    const roster = await this.transactions.run(ctx.user.branchId!, () =>
      this.service.listParticipants(ctx.scheduleId, ctx.user),
    );
    return roster
      .filter((item) => item.identity?.startsWith('user-'))
      .map((item) => ({
        userId: item.identity!.slice(5),
        displayName: item.displayName,
        connected: item.connected,
      }));
  }

  /** Sửa trạng thái trong một transaction ngắn rồi phát cho cả lớp sau commit. */
  private async mutateLive(
    ctx: LiveCommandContext,
    work: (draft: LiveStateDraft, m: EntityManager) => Promise<void> | void,
  ): Promise<LiveState> {
    const run = () =>
      this.transactions.run(ctx.user.branchId!, () =>
        this.liveState.mutate(ctx.schedule, ctx.actor.userId, work),
      );
    let state: LiveState;
    try {
      state = await run();
    } catch (error) {
      // Hai lệnh đầu tiên cùng tạo dòng trạng thái: thử lại một lần.
      if (
        error instanceof QueryFailedError &&
        (error.driverError as { code?: string } | undefined)?.code === '23505'
      )
        state = await run();
      else throw error;
    }
    await this.events.publishClassroom(this.liveState.notifyPayload(state));
    return state;
  }

  private invalidateBoardAccess(scheduleId: string) {
    for (const key of this.boardAccess.keys())
      if (key.startsWith(scheduleId + ':')) this.boardAccess.delete(key);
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
