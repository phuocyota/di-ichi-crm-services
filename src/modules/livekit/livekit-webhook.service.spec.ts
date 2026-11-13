import { OnlineRoomCleanupService } from './online-room-cleanup.service';
import { LiveKitService } from './livekit.service';
import { QueryFailedError, Repository } from 'typeorm';
import { WebhookEvent } from 'livekit-server-sdk';
import { LiveKitWebhookService } from './livekit-webhook.service';
import { LiveKitSessionStoreService } from './livekit-session-store.service';
import { LiveKitSessionEntity } from './livekit-session.entity';
import { LiveKitParticipantSessionEntity } from './livekit-participant-session.entity';
import { LiveKitRecordingEntity } from './livekit-recording.entity';
import { UserAccountEntity } from '../user-account/user-account.entity';
import { RealtimeEvents } from 'src/realtime/realtime-events.service';

describe('LiveKit webhook persistence', () => {
  const sessionRepo = { findOneBy: jest.fn() };
  const participantRepo = {
    existsBy: jest.fn(),
    create: jest.fn(),
    save: jest.fn(),
  };
  const store = { markRoomEnded: jest.fn() };
  const service = new LiveKitWebhookService(
    sessionRepo as unknown as Repository<LiveKitSessionEntity>,
    participantRepo as unknown as Repository<LiveKitParticipantSessionEntity>,
    {} as Repository<LiveKitRecordingEntity>,
    {} as Repository<UserAccountEntity>,
    store as unknown as LiveKitSessionStoreService,
    {} as LiveKitService,
    {} as OnlineRoomCleanupService,
  );
  const joined = () =>
    WebhookEvent.fromJson({
      event: 'participant_joined',
      createdAt: '100',
      room: { name: 'schedule-test', sid: 'RM_test' },
      participant: { identity: 'external', sid: 'PA_test', joinedAt: '99' },
    });
  const dbError = (code: string, constraint: string) =>
    new QueryFailedError(
      'insert',
      [],
      Object.assign(new Error('database error'), { code, constraint }),
    );
  beforeEach(() => {
    jest.resetAllMocks();
    sessionRepo.findOneBy.mockResolvedValue({ id: 'session' });
    participantRepo.existsBy.mockResolvedValue(false);
    participantRepo.create.mockImplementation((value: unknown) => value);
  });
  it('passes the room SID and event time to conditional close', async () => {
    await service.handle(
      WebhookEvent.fromJson({
        event: 'room_finished',
        createdAt: '100',
        room: { name: 'room', sid: 'RM_old' },
      }),
    );
    expect(store.markRoomEnded).toHaveBeenCalledWith(
      'room',
      'RM_old',
      new Date(100000),
    );
  });
  it('publishes room-ended only for the stored matching SID after close', async () => {
    const publishClassroom = jest.fn().mockResolvedValue(undefined);
    const realtimeService = new LiveKitWebhookService(
      sessionRepo as never,
      participantRepo as never,
      {} as never,
      {} as never,
      store as never,
      {} as LiveKitService,
      {} as OnlineRoomCleanupService,
      { publishClassroom } as unknown as RealtimeEvents,
    );
    const event = WebhookEvent.fromJson({
      event: 'room_finished',
      room: { name: 'room', sid: 'RM_current' },
    });
    sessionRepo.findOneBy.mockResolvedValueOnce({
      scheduleId: 'schedule-1',
      endedAt: new Date(),
    });
    await realtimeService.handle(event);
    expect(sessionRepo.findOneBy).toHaveBeenCalledWith({
      roomName: 'room',
      livekitRoomSid: 'RM_current',
    });
    expect(publishClassroom).toHaveBeenCalledWith({
      event: 'classroom:ended',
      scheduleId: 'schedule-1',
    });
    publishClassroom.mockClear();
    sessionRepo.findOneBy.mockResolvedValueOnce(null);
    await realtimeService.handle(event);
    expect(publishClassroom).not.toHaveBeenCalled();
  });
  it('skips known duplicate participant delivery', async () => {
    participantRepo.existsBy.mockResolvedValue(true);
    await service.handle(joined());
    expect(participantRepo.save).not.toHaveBeenCalled();
  });
  it('handles concurrent inserts only when the participant SID constraint conflicts', async () => {
    participantRepo.save
      .mockResolvedValueOnce({})
      .mockRejectedValueOnce(dbError('23505', 'uq_livekit_participant_sid'));
    await expect(
      Promise.all([service.handle(joined()), service.handle(joined())]),
    ).resolves.toEqual([undefined, undefined]);
    expect(participantRepo.save).toHaveBeenCalledTimes(2);
  });
  it('propagates other constraints and database failures', async () => {
    for (const error of [
      dbError('23505', 'other_unique'),
      dbError('23503', 'foreign_key'),
      new Error('connection lost'),
    ]) {
      participantRepo.save.mockRejectedValueOnce(error);
      await expect(service.handle(joined())).rejects.toBe(error);
    }
  });
});
