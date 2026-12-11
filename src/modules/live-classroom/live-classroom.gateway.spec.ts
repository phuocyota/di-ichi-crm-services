import { Subject } from 'rxjs';
import type { Socket } from 'socket.io';
import { UserType } from 'src/common/enum/user-type.enum';
import { AuthGuard } from 'src/common/guard/auth.guard';
import { BranchTransactionService } from 'src/common/branch-scope/branch-transaction.service';
import { RealtimeEvents } from 'src/realtime/realtime-events.service';
import { LiveClassroomGateway } from './live-classroom.gateway';
import { LiveClassroomService } from './live-classroom.service';
import type { ClassroomLiveStateService } from './classroom-live-state.service';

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
      setOnlineAccessCacheReady: jest.fn(),
      invalidateOnlineAccess: jest.fn(),
      authorizeSchedule: jest
        .fn()
        .mockResolvedValue({ actor: { role: 'student' } }),
      authorizeRealtime: jest
        .fn()
        .mockResolvedValue({ actor: { role: 'student' } }),
      validateLessonPresentation: jest.fn(),
      getPermissions: jest.fn().mockResolvedValue(permissions),
      socketRoom: (id: string) => `schedule:${id}`,
    };
    const auth = {
      authenticateToken: jest.fn().mockResolvedValue(user),
    };
    const transactions = {
      run: jest.fn((_branch: string, work: () => Promise<unknown>) => work()),
    };
    const events = {
      classroom: new Subject(),
      availability: new Subject(),
      ready: true,
      publishClassroom: jest.fn().mockResolvedValue(undefined),
    };
    const liveState = {
      get: jest.fn().mockResolvedValue({ scheduleId, version: 0 }),
      mutate: jest.fn(),
      hasLiveRecording: jest.fn().mockResolvedValue(false),
      random: (max: number) => max - 1,
      notifyPayload: jest.fn((state: { scheduleId: string }) => ({
        event: 'live-state:changed',
        scheduleId: state.scheduleId,
        state,
      })),
    };
    const gateway = new LiveClassroomGateway(
      service as unknown as LiveClassroomService,
      auth as unknown as AuthGuard,
      transactions as unknown as BranchTransactionService,
      events as unknown as RealtimeEvents,
      liveState as unknown as ClassroomLiveStateService,
    );
    const emit = jest.fn();
    const to = jest.fn(() => ({ emit }));
    gateway.server = { to, local: { to } } as never;
    const join = jest.fn();
    const client = {
      id: 'client',
      connected: true,
      data: { user },
      handshake: { auth: { token: 'test-token' } },
      rooms: new Set(),
      join,
      leave: jest.fn(),
      to,
      disconnect: jest.fn(),
    } as unknown as Socket;
    return {
      gateway,
      liveState,
      service,
      client,
      auth,
      events,
      transactions,
      to,
      emit,
      permissions,
      join,
    };
  }
  it('watches only authorized schedules without participating in the roster', async () => {
    const { gateway, service, client, auth, transactions, join } = setup();
    expect(
      await gateway.watchRooms(client, {
        scheduleIds: [scheduleId, scheduleId],
      }),
    ).toEqual({ ok: true, scheduleIds: [scheduleId], realtimeReady: true });
    expect(auth.authenticateToken).toHaveBeenCalledWith('test-token');
    expect(transactions.run).toHaveBeenCalledWith(
      'branch-1',
      expect.any(Function),
    );
    expect(service.authorizeSchedule).toHaveBeenCalledTimes(1);
    expect(join).toHaveBeenCalledWith(`schedule:${scheduleId}`);
  });
  it('returns current permissions after a join or reconnect', async () => {
    const { gateway, client, permissions, join } = setup();
    expect(await gateway.joinRoom(client, { scheduleId })).toEqual(
      expect.objectContaining({ scheduleId, permissions }),
    );
    expect(join).toHaveBeenCalledWith(`schedule:${scheduleId}`);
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
  it('chuyển tiếp classroom:admission-changed và xóa cache truy cập của buổi học', () => {
    const { gateway, events, service, to, emit } = setup();
    gateway.onModuleInit();
    const change = { studentId: 'student-1', admissionStatus: 'admitted' };
    events.classroom.next({
      event: 'classroom:admission-changed',
      scheduleId,
      ...change,
    });
    expect(service.invalidateOnlineAccess).toHaveBeenCalledWith(scheduleId);
    expect(to).toHaveBeenCalledWith(`schedule:${scheduleId}`);
    expect(emit).toHaveBeenCalledWith('classroom:admission-changed', {
      scheduleId,
      ...change,
    });
    gateway.onModuleDestroy();
  });
  it('rejects revoked authentication on every interaction', async () => {
    const { gateway, client, auth, join } = setup();
    auth.authenticateToken.mockRejectedValue(new Error('revoked'));
    await expect(
      gateway.watchRooms(client, { scheduleIds: [scheduleId] }),
    ).rejects.toThrow('revoked');
    expect(join).not.toHaveBeenCalled();
  });
  it('chỉ relay trình chiếu đã được service xác thực trong branch transaction', async () => {
    const { gateway, service, client, emit, transactions } = setup();
    const data = { planId: 'plan-id', slideIndex: 0, revision: 1 };
    service.validateLessonPresentation.mockResolvedValue({
      classId: 'class-id',
      data,
    });
    await expect(
      gateway.presentLesson(client, { scheduleId, data }),
    ).resolves.toMatchObject({ ok: true, classId: 'class-id', data });
    expect(transactions.run).toHaveBeenCalledWith(
      'branch-1',
      expect.any(Function),
    );
    expect(emit).toHaveBeenCalledWith(
      'lesson:presentation',
      expect.objectContaining({ scheduleId, userId: 'user-1', data }),
    );
    emit.mockClear();
    service.validateLessonPresentation.mockRejectedValue(
      new Error('Không có quyền trình chiếu'),
    );
    await expect(
      gateway.presentLesson(client, { scheduleId, data }),
    ).rejects.toThrow('Không có quyền');
    expect(emit).not.toHaveBeenCalled();
  });
  it('chỉ yêu cầu đồng bộ giáo án khi vẫn còn quyền truy cập phòng', async () => {
    const { gateway, service, client, emit } = setup();
    await gateway.requestLesson(client, { scheduleId });
    expect(emit).toHaveBeenCalledWith('lesson:request', { scheduleId });
    emit.mockClear();
    service.authorizeRealtime.mockRejectedValue(
      new Error('Buổi học đã kết thúc'),
    );
    await expect(gateway.requestLesson(client, { scheduleId })).rejects.toThrow(
      'đã kết thúc',
    );
    expect(emit).not.toHaveBeenCalled();
  });

  it('does not relay board writes without the current write permission', async () => {
    const { gateway, client, emit } = setup();
    await expect(
      gateway.draw(client, { scheduleId, data: { id: 'stroke' } }),
    ).rejects.toThrow('Bạn không có quyền');
    expect(emit).not.toHaveBeenCalled();
  });
  it('cache quyền bảng theo socket và làm mới khi quyền thay đổi', async () => {
    const { gateway, client, service, auth, events, permissions, emit } =
      setup();
    gateway.onModuleInit();
    Object.assign(permissions, { canWriteBoard: true });
    await gateway.pointer(client, { scheduleId, data: { x: 1 } });
    await gateway.pointer(client, { scheduleId, data: { x: 2 } });
    expect(auth.authenticateToken).toHaveBeenCalledTimes(1);
    expect(service.getPermissions).toHaveBeenCalledTimes(1);
    expect(emit).toHaveBeenCalledTimes(2);

    service.getPermissions.mockResolvedValue({
      canWriteBoard: false,
      canControlBoard: false,
    });
    events.classroom.next({
      event: 'classroom:permission-changed',
      scheduleId,
    });
    emit.mockClear();
    await expect(
      gateway.pointer(client, { scheduleId, data: { x: 3 } }),
    ).rejects.toThrow('Bạn không có quyền');
    expect(emit).not.toHaveBeenCalled();
    expect(service.getPermissions).toHaveBeenCalledTimes(2);
    gateway.onModuleDestroy();
  });
  it('không cache quyền bảng khi LISTEN chưa sẵn sàng', async () => {
    const { gateway, client, service, events, permissions } = setup();
    events.ready = false;
    Object.assign(permissions, { canWriteBoard: true });
    await gateway.pointer(client, { scheduleId, data: { x: 1 } });
    await gateway.pointer(client, { scheduleId, data: { x: 2 } });
    expect(service.getPermissions).toHaveBeenCalledTimes(2);
  });
  describe('live classroom tools', () => {
    const OLD_ENV = process.env;
    beforeEach(() => {
      process.env = {
        ...OLD_ENV,
        ONLINE_CLASSROOM_TOOLS_ENABLED: 'true',
        ONLINE_BREAKOUT_ENABLED: 'true',
      };
    });
    afterEach(() => {
      process.env = OLD_ENV;
    });
    function asTeacher(ctx: ReturnType<typeof setup>, host = true) {
      const actor = {
        role: 'teacher',
        userId: 'teacher-user',
        staffId: 'staff-1',
        displayName: 'Cô Lan',
      };
      const schedule = {
        id: scheduleId,
        teacherId: host ? 'staff-1' : 'other',
        branchId: 'branch-1',
      };
      ctx.service.authorizeRealtime.mockResolvedValue({
        actor,
        schedule,
      });
      ctx.liveState.mutate.mockImplementation(
        async (
          _schedule: unknown,
          _user: string,
          work: (draft: unknown, m: unknown) => unknown,
        ) => {
          const draft = {
            settings: { studentEffectsAllowed: true },
            activity: null,
            breakout: null,
          };
          await work(draft, {});
          return { scheduleId, version: 1, ...draft };
        },
      );
      return actor;
    }

    it('rolls dice for the host and publishes the new state after commit', async () => {
      const ctx = setup();
      asTeacher(ctx);
      const state = (await ctx.gateway.dice(ctx.client, {
        scheduleId,
        count: 2,
      })) as {
        activity: { values: number[] };
      };
      expect(state.activity.values).toEqual([6, 6]);
      expect(ctx.events.publishClassroom).toHaveBeenCalledWith(
        expect.objectContaining({ event: 'live-state:changed', scheduleId }),
      );
    });

    it('rejects students, non-host teachers, disabled flags and rapid commands', async () => {
      const student = setup();
      student.service.authorizeRealtime.mockResolvedValue({
        actor: { role: 'student', userId: 'user-1' },
        schedule: { id: scheduleId, teacherId: 'staff-1' },
      });
      await expect(
        student.gateway.dice(student.client, { scheduleId, count: 1 }),
      ).rejects.toThrow('Chỉ giáo viên chính được điều khiển');

      const assistant = setup();
      asTeacher(assistant, false);
      await expect(
        assistant.gateway.dice(assistant.client, { scheduleId, count: 1 }),
      ).rejects.toThrow('Chỉ giáo viên chính được điều khiển');

      const rapid = setup();
      asTeacher(rapid);
      await rapid.gateway.dice(rapid.client, { scheduleId, count: 1 });
      await expect(
        rapid.gateway.dice(rapid.client, { scheduleId, count: 1 }),
      ).rejects.toThrow('Thao tác quá nhanh, vui lòng thử lại');

      process.env.ONLINE_BREAKOUT_ENABLED = 'false';
      const disabled = setup();
      asTeacher(disabled);
      await expect(
        disabled.gateway.openBreakout(disabled.client, {
          scheduleId,
          rooms: [],
          mode: 'auto',
        }),
      ).rejects.toThrow('Tính năng chưa được bật');
      expect(disabled.events.publishClassroom).not.toHaveBeenCalled();
    });

    it('maps business errors to WsException and refuses breakout while recording', async () => {
      const ctx = setup();
      asTeacher(ctx);
      (ctx.service as Record<string, unknown>).listParticipants = jest
        .fn()
        .mockResolvedValue([
          { identity: 'user-s1', displayName: 'An', connected: true },
          { identity: 'user-s2', displayName: 'Bình', connected: true },
        ]);
      ctx.liveState.hasLiveRecording.mockResolvedValue(true);
      await expect(
        ctx.gateway.openBreakout(ctx.client, {
          scheduleId,
          rooms: [{ name: 'A' }, { name: 'B' }],
          mode: 'auto',
        }),
      ).rejects.toThrow('Hãy dừng ghi hình trước khi chia nhóm');
      expect(ctx.events.publishClassroom).not.toHaveBeenCalled();
    });

    it('spins the wheel over connected class students only', async () => {
      const ctx = setup();
      asTeacher(ctx);
      (ctx.service as Record<string, unknown>).listParticipants = jest
        .fn()
        .mockResolvedValue([
          { identity: 'user-s1', displayName: 'An', connected: false },
          { identity: 'user-s2', displayName: 'Bình', connected: true },
          {
            identity: null,
            displayName: 'Chưa có tài khoản',
            connected: false,
          },
        ]);
      const state = (await ctx.gateway.wheel(ctx.client, { scheduleId })) as {
        activity: { pickedUserId: string; candidates: unknown[] };
      };
      expect(state.activity.pickedUserId).toBe('s2');
      expect(state.activity.candidates).toHaveLength(1);
    });

    it('lets only students in a group ask for help', async () => {
      const ctx = setup();
      asTeacher(ctx);
      await expect(
        ctx.gateway.helpBreakout(ctx.client, { scheduleId }),
      ).rejects.toThrow('Chỉ học sinh có thể gọi giáo viên');
    });

    it('adds features and live state to the join acknowledgement', async () => {
      const ctx = setup();
      ctx.service.authorizeRealtime.mockResolvedValue({
        actor: { role: 'student', userId: 'user-1', displayName: 'An' },
      });
      const ack = (await ctx.gateway.joinRoom(ctx.client, {
        scheduleId,
      })) as Record<string, unknown>;
      expect(ack.features).toEqual({ tools: true, breakout: true });
      expect(ack.liveState).toEqual({ scheduleId, version: 0 });
      expect(typeof ack.serverNow).toBe('string');
    });
  });
});
