import { ConflictException, ForbiddenException } from '@nestjs/common';
import { EgressInfo, EgressStatus, WebhookEvent } from 'livekit-server-sdk';
import { tmpdir } from 'node:os';
import { FindOperator } from 'typeorm';
import { LiveKitRecordingEntity } from '../livekit/livekit-recording.entity';
import {
  applyEgressInfo,
  recordingIdFromEgress,
} from '../livekit/livekit-recording-state';
import {
  LiveKitRecordingStatus,
  LiveKitSessionStatus,
} from '../livekit/livekit.enum';
import { LiveKitWebhookService } from '../livekit/livekit-webhook.service';
import { UserAccountEntity } from '../user-account/user-account.entity';
import {
  signPlaybackToken,
  verifyPlaybackToken,
} from './classroom-recording-token';
import { ClassroomRecordingService } from './classroom-recording.service';
import { parseRange } from './classroom-recording.controller';

const SCHEDULE = '11111111-1111-4111-8111-111111111111';
const SESSION = '22222222-2222-4222-8222-222222222222';
const BRANCH = '33333333-3333-4333-8333-333333333333';
const TEACHER = '44444444-4444-4444-8444-444444444444';
const ROOM = 'schedule-' + SCHEDULE + '-g-2';
const user = { userId: 'user-1' } as never;

type Row = Record<string, unknown>;

/** Repository trong bộ nhớ: đủ cho findOneBy/findOne/find/save/create với In và IsNull. */
function memoryRepo(rows: Row[]) {
  const matches = (row: Row, where: Row) =>
    Object.entries(where).every(([key, expected]) => {
      const value = row[key];
      if (expected instanceof FindOperator) {
        if (expected.type === 'isNull')
          return value === null || value === undefined;
        if (expected.type === 'in')
          return (expected.value as unknown[]).includes(value);
        // Service chỉ dùng Not(IsNull()).
        if (expected.type === 'not')
          return value !== null && value !== undefined;
        throw new Error('operator ' + expected.type);
      }
      return value === expected;
    });
  return {
    rows,
    create: (value: Row) => ({ ...value }),
    findOneBy: jest.fn((where: Row) => {
      const row = rows.find((item) => matches(item, where));
      return Promise.resolve(row ? { ...row } : null);
    }),
    findOne: jest.fn(({ where }: { where: Row }) => {
      const row = rows.find((item) => matches(item, where));
      return Promise.resolve(row ? { ...row } : null);
    }),
    save: jest.fn((value: Row) => {
      const now = new Date();
      const index = rows.findIndex((item) => item.id === value.id);
      const saved = {
        createdAt: now,
        ...value,
        id: value.id ?? 'generated-' + rows.length,
        updatedAt: now,
      };
      if (index >= 0) rows[index] = saved;
      else rows.push(saved);
      return Promise.resolve({ ...saved });
    }),
  };
}

function setup(options: { canManage?: boolean; sessionStatus?: string } = {}) {
  process.env.CLASSROOM_RECORDING_ENABLED = 'true';
  process.env.CLASSROOM_RECORDING_LOCAL_ROOT = tmpdir();
  process.env.CLASSROOM_RECORDING_EGRESS_ROOT = '/out';
  process.env.CLASSROOM_RECORDING_MIN_FREE_GB = '0';
  const recordings = memoryRepo([]);
  const sessions = memoryRepo([
    {
      id: SESSION,
      scheduleId: SCHEDULE,
      roomName: 'schedule-' + SCHEDULE + '-g-2',
      scopeBranchId: BRANCH,
      status: options.sessionStatus ?? LiveKitSessionStatus.ACTIVE,
      finalizedAt: null,
    },
  ]);
  const users = memoryRepo([
    { id: TEACHER, staffId: 'staff-1', tokenVersion: 3 },
  ]);
  const manager = {
    getRepository: (entity: unknown) =>
      entity === LiveKitRecordingEntity
        ? recordings
        : entity === UserAccountEntity
          ? users
          : sessions,
  };
  const store = {
    phase: jest.fn((work: (m: unknown) => Promise<unknown>) => work(manager)),
    assertTransportSafe: jest.fn(),
  };
  const classroom = {
    recordingAccess: jest.fn().mockResolvedValue({
      canManage: options.canManage ?? true,
    }),
  };
  const egress = {
    startRoomComposite: jest.fn(),
    stop: jest.fn(),
    find: jest.fn(),
  };
  const webhook = new LiveKitWebhookService(
    sessions as never,
    {} as never,
    recordings as never,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
  );
  const service = new ClassroomRecordingService(
    classroom as never,
    store as never,
    egress as never,
    recordings as never,
    webhook,
  );
  service.onModuleInit();
  return { service, egress, recordings, sessions, classroom, webhook };
}

const egressInfo = (fields: Record<string, unknown>) =>
  EgressInfo.fromJson({ egressId: 'EG_1', roomName: 'room', ...fields });

describe('ClassroomRecordingService', () => {
  afterEach(() => {
    delete process.env.CLASSROOM_RECORDING_ENABLED;
  });

  it('starts recording by default and stores the egress id', async () => {
    const { service, egress, recordings } = setup();
    delete process.env.CLASSROOM_RECORDING_ENABLED;
    egress.startRoomComposite.mockResolvedValue(
      egressInfo({ status: 'EGRESS_STARTING' }),
    );
    const view = await service.start(SCHEDULE, user);
    const [roomName, filepath, layout] = egress.startRoomComposite.mock
      .calls[0] as string[];
    expect(roomName).toBe('schedule-' + SCHEDULE + '-g-2');
    expect(filepath).toBe(`/out/classrooms/${SCHEDULE}/${view.id}.mp4`);
    expect(layout).toBe('speaker');
    expect(recordings.rows[0]).toMatchObject({
      egressId: 'EG_1',
      scheduleId: SCHEDULE,
      scopeBranchId: BRANCH,
      startedBy: 'user-1',
      status: LiveKitRecordingStatus.STARTING,
    });
    expect(view.status).toBe('starting');
  });

  it('refuses non-managers and inactive sessions without calling Egress', async () => {
    const forbidden = setup({ canManage: false });
    await expect(
      forbidden.service.start(SCHEDULE, user),
    ).rejects.toBeInstanceOf(ForbiddenException);
    const ended = setup({ sessionStatus: LiveKitSessionStatus.ENDED });
    await expect(ended.service.start(SCHEDULE, user)).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(forbidden.egress.startRoomComposite).not.toHaveBeenCalled();
    expect(ended.egress.startRoomComposite).not.toHaveBeenCalled();
  });

  it('rejects a second recording while one is live', async () => {
    const { service, egress } = setup();
    egress.startRoomComposite.mockResolvedValue(
      egressInfo({ status: 'EGRESS_ACTIVE' }),
    );
    await service.start(SCHEDULE, user);
    await expect(service.start(SCHEDULE, user)).rejects.toThrow(
      'Lớp học đang được ghi hình',
    );
    expect(egress.startRoomComposite).toHaveBeenCalledTimes(1);
  });

  it('marks the reservation failed when Egress cannot start', async () => {
    const { service, egress, recordings } = setup();
    egress.startRoomComposite.mockRejectedValue(new Error('egress down'));
    await expect(service.start(SCHEDULE, user)).rejects.toThrow('egress down');
    expect(recordings.rows[0].status).toBe(LiveKitRecordingStatus.FAILED);
    // Bản ghi lỗi không chặn lần ghi tiếp theo.
    egress.startRoomComposite.mockResolvedValue(
      egressInfo({ egressId: 'EG_2', status: 'EGRESS_STARTING' }),
    );
    await expect(service.start(SCHEDULE, user)).resolves.toMatchObject({
      status: 'starting',
    });
  });

  it('stops through Egress and reports stopping until the egress ends', async () => {
    const { service, egress, recordings } = setup();
    egress.startRoomComposite.mockResolvedValue(
      egressInfo({ status: 'EGRESS_ACTIVE' }),
    );
    const started = await service.start(SCHEDULE, user);
    egress.stop.mockResolvedValue(egressInfo({ status: 'EGRESS_ENDING' }));
    const view = await service.stop(SCHEDULE, started.id, user);
    expect(egress.stop).toHaveBeenCalledWith('EG_1');
    expect(view.status).toBe('stopping');
    expect(recordings.rows[0].stoppedBy).toBe('user-1');
  });

  it('returns enabled false and skips access checks when the feature is off', async () => {
    const { service, classroom } = setup();
    process.env.CLASSROOM_RECORDING_ENABLED = 'false';
    await expect(service.current(SCHEDULE, user)).resolves.toEqual({
      enabled: false,
      canManage: false,
      recording: null,
    });
    expect(classroom.recordingAccess).not.toHaveBeenCalled();
  });

  it('serves files only with a matching playback token', async () => {
    process.env.JWT_SECRET = 'test-secret';
    const { token } = signPlaybackToken(
      { sub: 'user-1', rid: 'rec-1', purpose: 'playback' },
      60,
    );
    expect(verifyPlaybackToken(token)).toEqual({
      sub: 'user-1',
      rid: 'rec-1',
      purpose: 'playback',
    });
    const { service } = setup();
    await expect(
      service.openForPlayback('rec-1', token, 'download'),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      service.openForPlayback('rec-2', token, 'playback'),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});

describe('auto recording', () => {
  afterEach(() => {
    delete process.env.CLASSROOM_RECORDING_ENABLED;
  });
  const identity = 'user-' + TEACHER;

  it('starts when the webhook reports the host teacher publishing a track', async () => {
    const { webhook, egress, recordings, classroom } = setup();
    egress.startRoomComposite.mockResolvedValue(
      egressInfo({ status: 'EGRESS_ACTIVE' }),
    );
    await webhook.handle(
      WebhookEvent.fromJson({
        event: 'track_published',
        room: { name: ROOM, sid: 'RM_1' },
        participant: { identity, sid: 'PA_1' },
      }),
    );
    await new Promise((done) => setTimeout(done, 20));
    expect(egress.startRoomComposite).toHaveBeenCalledTimes(1);
    expect(classroom.recordingAccess).toHaveBeenCalledWith(SCHEDULE, {
      userId: TEACHER,
      userType: 'TEACHER',
      tokenVersion: 3,
    });
    expect(recordings.rows[0]).toMatchObject({ startedBy: TEACHER });
  });

  it('records once for several tracks and again after the room itself ended', async () => {
    const { service, egress, recordings } = setup();
    egress.startRoomComposite.mockResolvedValue(
      egressInfo({ status: 'EGRESS_ACTIVE' }),
    );
    await service.autoStart(ROOM, identity);
    await service.autoStart(ROOM, identity);
    expect(egress.startRoomComposite).toHaveBeenCalledTimes(1);
    recordings.rows[0].status = LiveKitRecordingStatus.COMPLETED;
    await service.autoStart(ROOM, identity);
    expect(egress.startRoomComposite).toHaveBeenCalledTimes(2);
  });

  it('does not restart after a manual stop, but the teacher still can', async () => {
    const { service, egress, recordings } = setup();
    egress.startRoomComposite.mockResolvedValue(
      egressInfo({ status: 'EGRESS_ACTIVE' }),
    );
    await service.autoStart(ROOM, identity);
    egress.stop.mockResolvedValue(egressInfo({ status: 'EGRESS_COMPLETE' }));
    await service.stop(SCHEDULE, recordings.rows[0].id as string, user);
    await service.autoStart(ROOM, identity);
    expect(egress.startRoomComposite).toHaveBeenCalledTimes(1);
    await service.start(SCHEDULE, user);
    expect(egress.startRoomComposite).toHaveBeenCalledTimes(2);
  });

  it('ignores students, assistants, unknown rooms and the disabled feature', async () => {
    const assistant = setup({ canManage: false });
    await assistant.service.autoStart(ROOM, identity);
    expect(assistant.egress.startRoomComposite).not.toHaveBeenCalled();
    const { service, egress } = setup();
    await service.autoStart(ROOM, 'user-' + BRANCH);
    await service.autoStart(ROOM, 'EG_recorder');
    await service.autoStart('other-room', identity);
    process.env.CLASSROOM_RECORDING_ENABLED = 'false';
    await service.autoStart(ROOM, identity);
    expect(egress.startRoomComposite).not.toHaveBeenCalled();
  });

  it('never throws into the webhook when Egress is down', async () => {
    const { service, egress, recordings } = setup();
    egress.startRoomComposite.mockRejectedValue(new Error('egress down'));
    await expect(service.autoStart(ROOM, identity)).resolves.toBeUndefined();
    expect(recordings.rows[0].status).toBe(LiveKitRecordingStatus.FAILED);
  });
});

describe('egress state', () => {
  const recording = (status: LiveKitRecordingStatus) =>
    ({ status }) as LiveKitRecordingEntity;

  it('only moves forward and records file size and duration', () => {
    const row = recording(LiveKitRecordingStatus.ACTIVE);
    expect(
      applyEgressInfo(row, egressInfo({ status: 'EGRESS_STARTING' })),
    ).toBe(false);
    expect(
      applyEgressInfo(
        row,
        egressInfo({
          status: 'EGRESS_COMPLETE',
          startedAt: '1000000000000000000',
          endedAt: '1000000060000000000',
          fileResults: [
            { filename: 'a.mp4', size: '2048', duration: '60000000000' },
          ],
        }),
      ),
    ).toBe(true);
    expect(row).toMatchObject({
      status: LiveKitRecordingStatus.COMPLETED,
      sizeBytes: '2048',
      durationMs: '60000',
    });
    expect(applyEgressInfo(row, egressInfo({ status: 'EGRESS_ACTIVE' }))).toBe(
      false,
    );
    expect(row.status).toBe(LiveKitRecordingStatus.COMPLETED);
  });

  it('treats limit reached without a file as failed', () => {
    const row = recording(LiveKitRecordingStatus.ACTIVE);
    applyEgressInfo(row, egressInfo({ status: 'EGRESS_LIMIT_REACHED' }));
    expect(row.status).toBe(LiveKitRecordingStatus.FAILED);
    expect(EgressStatus.EGRESS_LIMIT_REACHED).toBeDefined();
  });

  it('finds the reserved recording id from the requested file path', () => {
    const id = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
    expect(
      recordingIdFromEgress(
        egressInfo({
          roomComposite: {
            roomName: 'room',
            fileOutputs: [{ filepath: `/out/classrooms/x/${id}.mp4` }],
          },
        }),
      ),
    ).toBe(id);
    expect(recordingIdFromEgress(egressInfo({}))).toBeNull();
  });

  it('parses single byte ranges', () => {
    expect(parseRange(undefined, 10)).toBeNull();
    expect(parseRange('bytes=2-', 10)).toEqual({ start: 2, end: 9 });
    expect(parseRange('bytes=-3', 10)).toEqual({ start: 7, end: 9 });
    expect(parseRange('bytes=12-', 10)).toBe('invalid');
  });
});

describe('LiveKit webhook egress', () => {
  it('attaches the egress to the reserved row before CRM saved its id', async () => {
    const id = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';
    const recordings = memoryRepo([
      {
        id,
        livekitSessionId: SESSION,
        egressId: null,
        status: LiveKitRecordingStatus.STARTING,
      },
    ]);
    const sessionRepo = {
      findOneBy: jest
        .fn()
        .mockResolvedValue({ id: SESSION, scheduleId: SCHEDULE }),
    };
    const webhook = new LiveKitWebhookService(
      sessionRepo as never,
      {} as never,
      recordings as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
    );
    await webhook.handle(
      WebhookEvent.fromJson({
        event: 'egress_started',
        egressInfo: {
          egressId: 'EG_9',
          roomName: 'room',
          status: 'EGRESS_ACTIVE',
          roomComposite: {
            roomName: 'room',
            fileOutputs: [{ filepath: `/out/classrooms/x/${id}.mp4` }],
          },
        },
      }),
    );
    expect(recordings.rows).toHaveLength(1);
    expect(recordings.rows[0]).toMatchObject({
      id,
      egressId: 'EG_9',
      status: LiveKitRecordingStatus.ACTIVE,
    });
  });
});
