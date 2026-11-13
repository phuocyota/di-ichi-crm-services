import { InternalServerErrorException } from '@nestjs/common';
import * as jwt from 'jsonwebtoken';
import { TwirpError, TrackSource } from 'livekit-server-sdk';
import { LiveKitService } from './livekit.service';

describe('LiveKitService', () => {
  let service: LiveKitService;

  beforeEach(() => {
    service = new LiveKitService();
    process.env.LIVEKIT_API_KEY = 'test-api-key';
    process.env.LIVEKIT_API_SECRET = 'test-api-secret-with-enough-length';
    process.env.LIVEKIT_PUBLIC_URL = 'wss://livekit.example.com';
    process.env.LIVEKIT_URL = 'https://livekit.internal';
  });

  afterEach(() => {
    delete process.env.LIVEKIT_API_KEY;
    delete process.env.LIVEKIT_API_SECRET;
    delete process.env.LIVEKIT_PUBLIC_URL;
    delete process.env.LIVEKIT_URL;
    delete process.env.LIVEKIT_TOKEN_TTL_SECONDS;
    jest.restoreAllMocks();
  });

  it('tạo token tham gia phòng với đúng quyền và thời hạn', async () => {
    process.env.LIVEKIT_TOKEN_TTL_SECONDS = '3600';
    const result = await service.createParticipantToken({
      room: 'schedule-01',
      identity: 'user-01',
      name: 'Học viên 01',
      canPublishSources: [TrackSource.MICROPHONE],
    });
    const payload = jwt.decode(result.token) as {
      exp: number;
      nbf: number;
      video: {
        room: string;
        roomJoin: boolean;
        canPublishSources: string[];
      };
    };

    expect(result.serverUrl).toBe('wss://livekit.example.com');
    expect(payload.video).toMatchObject({
      room: 'schedule-01',
      roomJoin: true,
      canPublishSources: ['microphone'],
    });
    expect(payload.exp - payload.nbf).toBe(3600);
  });

  it('deleting an already absent room is idempotent but transport errors propagate', async () => {
    const deleteRoom = jest
      .fn()
      .mockRejectedValueOnce(
        new TwirpError('Not Found', 'missing', 404, 'not_found'),
      )
      .mockRejectedValueOnce(new Error('network'));
    jest
      .spyOn(service as never, 'getRoomClient')
      .mockReturnValue({ deleteRoom } as never);
    await expect(service.deleteRoom('room')).resolves.toBeUndefined();
    await expect(service.deleteRoom('room')).rejects.toBeInstanceOf(
      InternalServerErrorException,
    );
  });
  it('trả lại phòng hiện có thay vì tạo trùng', async () => {
    const existingRoom = { name: 'schedule-01' };
    const client = {
      listRooms: jest.fn().mockResolvedValue([existingRoom]),
      createRoom: jest.fn(),
    };
    jest
      .spyOn(service as never, 'getRoomClient')
      .mockReturnValue(client as never);

    await expect(service.ensureRoom({ name: 'schedule-01' })).resolves.toBe(
      existingRoom,
    );
    expect(client.createRoom).not.toHaveBeenCalled();
  });

  it('từ chối khi thiếu cấu hình LiveKit', async () => {
    delete process.env.LIVEKIT_API_SECRET;

    await expect(
      service.createParticipantToken({
        room: 'schedule-01',
        identity: 'user-01',
      }),
    ).rejects.toBeInstanceOf(InternalServerErrorException);
  });
  it('distinguishes offline participants from LiveKit failures', async () => {
    const removeParticipant = jest.fn().mockResolvedValue(undefined);
    jest
      .spyOn(service as never, 'getRoomClient')
      .mockReturnValue({ removeParticipant } as never);
    await expect(service.removeParticipant('room', 'identity')).resolves.toBe(
      true,
    );
    removeParticipant.mockRejectedValueOnce(
      new TwirpError('Not Found', 'offline', 404, 'not_found'),
    );
    await expect(service.removeParticipant('room', 'identity')).resolves.toBe(
      false,
    );
    for (const error of [
      new Error('timeout'),
      new TwirpError('Unauthorized', 'invalid key', 401, 'unauthenticated'),
    ]) {
      removeParticipant.mockRejectedValueOnce(error);
      await expect(
        service.removeParticipant('room', 'identity'),
      ).rejects.toBeInstanceOf(InternalServerErrorException);
    }
  });
  it('R2-MIN-01 keeps SDK defaults with flags OFF and bounds enabled transport only', () => {
    const original = { ...process.env };
    const client = () =>
      (
        service as unknown as {
          getRoomClient(): {
            rpc: { requestTimeout: number; failover: boolean };
          };
        }
      ).getRoomClient().rpc;
    try {
      delete process.env.ONLINE_SESSION_LIFECYCLE_ENABLED;
      delete process.env.ONLINE_KICK_BAN_ENABLED;
      expect(client().failover).toBe(true);
      expect(client().requestTimeout).toBeGreaterThan(5);
      process.env.ONLINE_SESSION_LIFECYCLE_ENABLED = 'true';
      expect(client().failover).toBe(false);
      expect(client().requestTimeout).toBe(5);
      delete process.env.ONLINE_SESSION_LIFECYCLE_ENABLED;
      expect(client().failover).toBe(true);
    } finally {
      process.env = original;
    }
  });
});
