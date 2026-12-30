import { OnlineRoomCleanupService } from './online-room-cleanup.service';
import {
  enqueueCleanup,
  invalidLaunchClock,
  quarantineLaunch,
  launchOf,
  liveStartingLease,
  parseOnlineRoom,
  retiredOf,
  retireRoom,
  roomStateSignature,
  STARTING_LEASE_MS,
} from './online-room-state';
import { isUUID } from 'class-validator';
import { Injectable, Optional } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { type EgressInfo, type WebhookEvent } from 'livekit-server-sdk';
import {
  applyEgressInfo,
  recordingIdFromEgress,
} from './livekit-recording-state';
import { BaseService } from 'src/common/sql/base.service';
import { RealtimeEvents } from 'src/realtime/realtime-events.service';
import { IsNull, QueryFailedError, Repository } from 'typeorm';
import { UserAccountEntity } from '../user-account/user-account.entity';
import { LiveKitParticipantSessionEntity } from './livekit-participant-session.entity';
import { LiveKitRecordingEntity } from './livekit-recording.entity';
import { LiveKitSessionStoreService } from './livekit-session-store.service';
import { LiveKitSessionEntity } from './livekit-session.entity';
import { LiveKitService } from './livekit.service';
import {
  onlineFlag,
  onlineManagedEnabled,
} from '../live-classroom/online-classroom-flags';
import { OnlineSessionParticipantEntity } from './online-session-participant.entity';
import { LiveKitSessionStatus, LiveKitRecordingStatus } from './livekit.enum';

@Injectable()
export class LiveKitWebhookService extends BaseService {
  /** ClassroomRecordingModule gắn vào để tự ghi hình (module đó import LiveKitModule, không inject ngược được). */
  onTrackPublished?: (roomName: string, identity: string) => Promise<void>;

  constructor(
    @InjectRepository(LiveKitSessionEntity)
    private readonly sessionRepo: Repository<LiveKitSessionEntity>,
    @InjectRepository(LiveKitParticipantSessionEntity)
    private readonly participantRepo: Repository<LiveKitParticipantSessionEntity>,
    @InjectRepository(LiveKitRecordingEntity)
    private readonly recordingRepo: Repository<LiveKitRecordingEntity>,
    @InjectRepository(UserAccountEntity)
    private readonly userRepo: Repository<UserAccountEntity>,
    private readonly sessionStore: LiveKitSessionStoreService,
    private readonly livekit: LiveKitService,
    private readonly cleanup: OnlineRoomCleanupService,
    @Optional() private readonly realtime?: RealtimeEvents,
  ) {
    super();
  }

  async handle(event: WebhookEvent) {
    if (await this.rejectForbiddenConnection(event)) return;
    switch (event.event) {
      case 'room_started':
        await this.roomStarted(event);
        break;
      case 'room_finished':
        if (await this.finishManagedRoom(event)) break;
        if (event.room?.name) {
          await this.sessionStore.markRoomEnded(
            event.room.name,
            event.room.sid,
            this.eventDate(event),
          );
          if (this.realtime && event.room.sid) {
            // Match the actual SID so delayed webhooks cannot close a newer room.
            const session = await this.sessionRepo.findOneBy({
              roomName: event.room.name,
              livekitRoomSid: event.room?.sid ?? null,
            });
            if (session?.scheduleId && session.endedAt)
              await this.realtime.publishClassroom({
                event: 'classroom:ended',
                scheduleId: session.scheduleId,
              });
          }
        }
        break;
      case 'participant_joined':
        await this.participantJoined(event);
        break;
      case 'participant_left':
      case 'participant_connection_aborted':
        await this.participantLeft(event);
        break;
      case 'track_published':
        // Không chờ: khởi động Egress mất vài giây, không được giữ webhook của LiveKit.
        if (event.room?.name && event.participant?.identity)
          void this.onTrackPublished?.(
            event.room.name,
            event.participant.identity,
          );
        break;
      case 'egress_started':
      case 'egress_updated':
      case 'egress_ended':
        await this.recordEgress(event.egressInfo);
        break;
    }
  }

  /** Sprint 1: chặn token cũ độc lập với cấp token và Socket.IO; không thêm event log Sprint 4. */
  private async rejectForbiddenConnection(
    event: WebhookEvent,
  ): Promise<boolean> {
    const ban = onlineFlag('ONLINE_KICK_BAN_ENABLED');
    if (!['room_started', 'participant_joined'].includes(event.event))
      return false;
    const room = event.room;
    const parsed = parseOnlineRoom(room?.name ?? '');
    if (!room || !parsed) return false;
    const snapshot = await this.sessionRepo.findOneBy({
      scheduleId: parsed.scheduleId,
    });
    if (
      !onlineManagedEnabled() &&
      !parsed.generation &&
      !snapshot?.finalizedAt &&
      !launchOf(snapshot ?? new LiveKitSessionEntity())
    )
      return false;
    if (snapshot && invalidLaunchClock(snapshot)) {
      await this.sessionStore.withExistingLockedSession(
        parsed.scheduleId,
        async (m, session) => {
          if (
            session.metadata?.launchQuarantine !== true &&
            invalidLaunchClock(session)
          ) {
            quarantineLaunch(session);
            await m.save(session);
          }
        },
      );
      if (event.event === 'participant_joined' && event.participant?.identity)
        await this.livekit.removeParticipant(
          room.name,
          event.participant.identity,
        );
      return true;
    }
    if (!snapshot) {
      // Không DELETE khi row có thể chưa commit; token đã cấp phải có session commit.
      if (event.event === 'participant_joined' && event.participant?.identity)
        await this.livekit.removeParticipant(
          room.name,
          event.participant.identity,
        );
      return true;
    }
    // Fast path: đọc session dưới FOR SHARE, không ListRooms/khóa Schedule.
    if (event.event === 'participant_joined') {
      const allowed = await this.sessionStore.phase(async (m) => {
        const session = await m.getRepository(LiveKitSessionEntity).findOne({
          where: { scheduleId: parsed.scheduleId },
          lock: { mode: 'pessimistic_read' },
        });
        if (
          !session ||
          session.finalizedAt ||
          session.status !== LiveKitSessionStatus.ACTIVE ||
          session.roomName !== room.name ||
          session.livekitRoomSid !== room.sid ||
          launchOf(session)?.state === 'retired'
        )
          return false;
        const userId = event.participant?.identity
          ? this.userId(event.participant.identity)
          : null;
        const participant =
          ban && userId
            ? await m
                .getRepository(OnlineSessionParticipantEntity)
                .findOneBy({ livekitSessionId: session.id, userId })
            : null;
        return participant?.admissionStatus !== 'removed';
      });
      if (allowed) return false;
    }
    const observed = await this.livekit.findRoom(room.name);
    const decision = await this.sessionStore.withExistingLockedSession(
      parsed.scheduleId,
      async (m, session) => {
        if (roomStateSignature(session) !== roomStateSignature(snapshot)) {
          session.metadata = { ...session.metadata, reconcilePending: true };
          await m.save(session);
          return {
            skip: true,
            remove: false,
            intentId: undefined as string | undefined,
          };
        }
        const launch = launchOf(session);
        const current =
          session.roomName === room.name &&
          (!parsed.generation || launch?.generation === parsed.generation);
        const matchingSid = observed?.sid === room.sid;
        const active =
          current &&
          !session.finalizedAt &&
          session.status === LiveKitSessionStatus.ACTIVE &&
          session.livekitRoomSid === room.sid &&
          matchingSid &&
          launch?.state !== 'retired';
        if (active) {
          const userId = event.participant?.identity
            ? this.userId(event.participant.identity)
            : null;
          const participant =
            ban && userId
              ? await m
                  .getRepository(OnlineSessionParticipantEntity)
                  .findOneBy({ livekitSessionId: session.id, userId })
              : null;
          const removed = participant?.admissionStatus === 'removed';
          return {
            skip: event.event === 'room_started' || removed,
            remove: removed,
            intentId: undefined,
          };
        }
        if (!matchingSid)
          return { skip: true, remove: false, intentId: undefined };
        if (
          current &&
          launch?.generation &&
          !session.finalizedAt &&
          (liveStartingLease(launch) ||
            (launch.state === 'failed' &&
              Date.now() - launch.at < STARTING_LEASE_MS))
        ) {
          // Room sớm là hợp lệ, nhưng không ghi/nhận participant trước activation.
          return {
            skip: true,
            remove: event.event === 'participant_joined',
            intentId: undefined,
          };
        }
        let target = retiredOf(session).find(
          (v) => v.generation === parsed.generation && v.roomName === room.name,
        );
        if (current && launch?.generation) {
          retireRoom(session, launch);
          target = retiredOf(session).find(
            (v) => v.generation === launch.generation,
          );
        }
        const intent = target
          ? enqueueCleanup(session, { ...target, roomSid: room.sid })
          : undefined;
        if (!parsed.generation && (!current || session.finalizedAt)) {
          const legacy = enqueueCleanup(session, {
            generation: 'legacy',
            roomName: room.name,
            roomSid: room.sid,
          });
          await m.save(session);
          return {
            skip: true,
            remove: event.event === 'participant_joined',
            intentId: legacy.id,
          };
        }
        if (!target)
          session.metadata = { ...session.metadata, reconcilePending: true };
        await m.save(session);
        return {
          skip: true,
          remove: event.event === 'participant_joined',
          intentId: intent?.id,
        };
      },
    );
    // Mọi quyết định destructive đều xuất phát từ fresh conditional phase sau lookup.
    if (!decision) return true;
    if (decision.intentId)
      await this.cleanup.process(parsed.scheduleId, decision.intentId);
    else if (decision.remove && event.participant?.identity)
      await this.livekit.removeParticipant(
        room.name,
        event.participant.identity,
      );
    return decision.skip;
  }

  private async finishManagedRoom(event: WebhookEvent) {
    const room = event.room,
      parsed = parseOnlineRoom(room?.name ?? '');
    if (!room || !parsed?.generation) return false;
    const snapshot = await this.sessionRepo.findOneBy({
      scheduleId: parsed.scheduleId,
    });
    if (!snapshot) return true;
    if (await this.cleanup.quarantineInvalidClock(parsed.scheduleId))
      return true;
    const observed = await this.livekit.findRoom(room.name);
    const changed = await this.sessionStore.withExistingLockedSession(
      parsed.scheduleId,
      async (m, session) => {
        if (
          roomStateSignature(snapshot) !== roomStateSignature(session) ||
          (observed && observed.sid !== room.sid)
        ) {
          session.metadata = { ...session.metadata, reconcilePending: true };
          await m.save(session);
          return;
        }
        const launch = launchOf(session);
        if (
          session.finalizedAt ||
          session.roomName !== room.name ||
          launch?.generation !== parsed.generation ||
          (session.livekitRoomSid && session.livekitRoomSid !== room.sid)
        )
          return;
        session.endedAt = new Date(
          Math.max(
            this.eventDate(event).getTime(),
            session.startedAt?.getTime() ?? 0,
          ),
        );
        retireRoom(session, { ...launch, roomSid: room.sid });
        await m.save(session);
        return true;
      },
    );
    if (changed && this.realtime)
      await this.realtime.publishClassroom({
        event: 'classroom:ended',
        scheduleId: parsed.scheduleId,
      });
    return true;
  }

  private async roomStarted(event: WebhookEvent) {
    const room = event.room;
    if (!room?.name) return;
    const scheduleId = this.scheduleId(room.metadata);
    if (!scheduleId) return;
    await this.sessionStore.markRoomActive({
      scheduleId,
      roomName: room.name,
      roomSid: room.sid,
      metadata: { scheduleId },
    });
  }

  private async participantJoined(event: WebhookEvent) {
    const roomName = event.room?.name;
    const participant = event.participant;
    if (!roomName || !participant?.identity) return;
    if (parseOnlineRoom(roomName)?.generation || onlineManagedEnabled()) {
      await this.sessionStore
        .phase(async (m) => {
          const session = await m.getRepository(LiveKitSessionEntity).findOne({
            where: { roomName },
            lock: { mode: 'pessimistic_read' },
          });
          if (
            !session ||
            session.finalizedAt ||
            session.status !== LiveKitSessionStatus.ACTIVE ||
            session.livekitRoomSid !== event.room?.sid
          )
            return;
          const userId = this.userId(participant.identity);
          const ban = userId
            ? await m
                .getRepository(OnlineSessionParticipantEntity)
                .findOneBy({ livekitSessionId: session.id, userId })
            : null;
          if (
            onlineFlag('ONLINE_KICK_BAN_ENABLED') &&
            ban?.admissionStatus === 'removed'
          )
            return;
          const repo = m.getRepository(LiveKitParticipantSessionEntity);
          if (
            participant.sid &&
            (await repo.existsBy({ livekitParticipantSid: participant.sid }))
          )
            return;
          const knownUser =
            userId &&
            (await m.getRepository(UserAccountEntity).existsBy({ id: userId }))
              ? userId
              : null;
          await repo.save(
            repo.create({
              livekitSessionId: session.id,
              scopeBranchId: session.scopeBranchId,
              livekitRoomSid: event.room?.sid ?? null,
              livekitParticipantSid: participant.sid || null,
              userId: knownUser,
              identity: participant.identity,
              joinedAt: this.timestampDate(
                participant.joinedAt,
                this.eventDate(event),
              ),
            }),
          );
        })
        .catch((error: unknown) => {
          if (!this.duplicateParticipant(error, participant.sid)) throw error;
        });
      return;
    }
    const session = await this.sessionRepo.findOneBy({ roomName });
    if (!session) return;
    if (
      participant.sid &&
      (await this.participantRepo.existsBy({
        livekitParticipantSid: participant.sid,
      }))
    ) {
      return;
    }

    const parsedUserId = this.userId(participant.identity);
    const userId =
      parsedUserId && (await this.userRepo.existsBy({ id: parsedUserId }))
        ? parsedUserId
        : null;
    try {
      await this.participantRepo.save(
        this.participantRepo.create({
          livekitSessionId: session.id,
          userId,
          livekitParticipantSid: participant.sid || null,
          identity: participant.identity,
          joinedAt: this.timestampDate(
            participant.joinedAt,
            this.eventDate(event),
          ),
        }),
      );
    } catch (error) {
      if (!this.duplicateParticipant(error, participant.sid)) throw error;
    }
  }

  private duplicateParticipant(error: unknown, sid?: string) {
    if (!(error instanceof QueryFailedError) || !sid) return false;
    const driver = error.driverError as { code?: string; constraint?: string };
    return (
      driver.code === '23505' &&
      driver.constraint === 'uq_livekit_participant_sid'
    );
  }

  private async participantLeft(event: WebhookEvent) {
    const participant = event.participant;
    if (!participant?.identity) return;
    const parsed = parseOnlineRoom(event.room?.name ?? '');
    const session = parsed?.generation
      ? await this.sessionRepo.findOneBy({ scheduleId: parsed.scheduleId })
      : event.room?.name
        ? await this.sessionRepo.findOneBy({ roomName: event.room.name })
        : null;
    if (!session) return;
    const record = participant.sid
      ? await this.participantRepo.findOneBy({
          livekitSessionId: session.id,
          livekitParticipantSid: participant.sid,
        })
      : await this.participantRepo.findOne({
          where: {
            livekitSessionId: session.id,
            identity: participant.identity,
            leftAt: IsNull(),
          },
          order: { joinedAt: 'DESC' },
        });
    if (
      !record ||
      record.leftAt ||
      (parsed?.generation && record.livekitRoomSid !== event.room?.sid)
    )
      return;

    record.leftAt = this.eventDate(event);
    record.durationSeconds = Math.max(
      0,
      Math.floor((record.leftAt.getTime() - record.joinedAt.getTime()) / 1000),
    );
    record.disconnectReason = String(participant.disconnectReason);
    await this.participantRepo.save(record);
  }

  private async recordEgress(egress?: EgressInfo) {
    if (!egress?.egressId || !egress.roomName) return;
    const session = await this.sessionRepo.findOneBy({
      roomName: egress.roomName,
    });
    if (!session) return;
    // Webhook có thể đến trước khi CRM lưu egress_id cho bản ghi giữ chỗ: khớp theo tên file.
    const reservedId = recordingIdFromEgress(egress);
    const recording =
      (await this.recordingRepo.findOneBy({ egressId: egress.egressId })) ??
      (reservedId
        ? await this.recordingRepo.findOneBy({
            id: reservedId,
            livekitSessionId: session.id,
            egressId: IsNull(),
          })
        : null) ??
      this.recordingRepo.create({
        livekitSessionId: session.id,
        scheduleId: session.scheduleId,
        scopeBranchId: session.scopeBranchId,
        egressId: egress.egressId,
        status: LiveKitRecordingStatus.STARTING,
      });
    const attached = !recording.egressId;
    recording.egressId ??= egress.egressId;
    recording.scheduleId ??= session.scheduleId;
    if (!applyEgressInfo(recording, egress) && !attached && recording.id)
      return;
    try {
      await this.recordingRepo.save(recording);
    } catch (error) {
      // Egress ngoài CRM trong phòng đang có bản ghi chạy: không ghi đè bản ghi của giáo viên.
      if (
        error instanceof QueryFailedError &&
        (error.driverError as { constraint?: string } | undefined)
          ?.constraint === 'uq_livekit_recording_live_session'
      )
        return;
      throw error;
    }
  }

  private scheduleId(metadata?: string) {
    try {
      const value = JSON.parse(metadata || '{}') as { scheduleId?: unknown };
      return typeof value.scheduleId === 'string' &&
        this.isUuid(value.scheduleId)
        ? value.scheduleId
        : null;
    } catch {
      return null;
    }
  }

  private userId(identity: string) {
    const match = /^user-(.+)$/i.exec(identity);
    if (!match?.[1] || !this.isUuid(match[1])) return null;
    return match?.[1] ?? null;
  }

  private isUuid(value: string) {
    return isUUID(value);
  }

  private eventDate(event: WebhookEvent) {
    return this.timestampDate(event.createdAt, new Date());
  }

  private timestampDate(value: bigint, fallback = new Date()) {
    if (value <= 0n) return fallback;
    const numeric = Number(value);
    const milliseconds =
      numeric > 1e15
        ? numeric / 1e6
        : numeric > 1e12
          ? numeric
          : numeric * 1000;
    return new Date(milliseconds);
  }
}
