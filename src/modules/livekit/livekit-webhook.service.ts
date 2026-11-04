import { Injectable, Optional } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  EgressStatus,
  type EgressInfo,
  type WebhookEvent,
} from 'livekit-server-sdk';
import { BaseService } from 'src/common/sql/base.service';
import { RealtimeEvents } from 'src/realtime/realtime-events.service';
import { IsNull, QueryFailedError, Repository } from 'typeorm';
import { UserAccountEntity } from '../user-account/user-account.entity';
import { LiveKitParticipantSessionEntity } from './livekit-participant-session.entity';
import { LiveKitRecordingEntity } from './livekit-recording.entity';
import { LiveKitSessionStoreService } from './livekit-session-store.service';
import { LiveKitSessionEntity } from './livekit-session.entity';
import { LiveKitRecordingStatus } from './livekit.enum';

@Injectable()
export class LiveKitWebhookService extends BaseService {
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
    @Optional() private readonly realtime?: RealtimeEvents,
  ) {
    super();
  }

  async handle(event: WebhookEvent) {
    switch (event.event) {
      case 'room_started':
        await this.roomStarted(event);
        break;
      case 'room_finished':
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
              livekitRoomSid: event.room.sid,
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
      case 'egress_started':
      case 'egress_updated':
      case 'egress_ended':
        await this.recordEgress(event.egressInfo);
        break;
    }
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
      if (error instanceof QueryFailedError) {
        const driverError = error.driverError as {
          code?: string;
          constraint?: string;
        };
        if (
          participant.sid &&
          driverError.code === '23505' &&
          driverError.constraint === 'uq_livekit_participant_sid'
        )
          return;
      }
      throw error;
    }
  }

  private async participantLeft(event: WebhookEvent) {
    const participant = event.participant;
    if (!participant?.identity) return;
    const session = event.room?.name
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
    if (!record || record.leftAt) return;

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
    const recording =
      (await this.recordingRepo.findOneBy({ egressId: egress.egressId })) ??
      this.recordingRepo.create({
        livekitSessionId: session.id,
        egressId: egress.egressId,
      });
    recording.status = this.recordingStatus(egress.status);
    recording.startedAt = this.timestampDate(
      egress.startedAt,
      recording.startedAt ?? undefined,
    );
    recording.endedAt = this.optionalTimestampDate(egress.endedAt);
    recording.outputUrl =
      egress.fileResults[0]?.location ||
      egress.segmentResults[0]?.playlistLocation ||
      egress.manifestLocation ||
      recording.outputUrl;
    recording.errorMessage = egress.error || null;
    await this.recordingRepo.save(recording);
  }

  private recordingStatus(status: EgressStatus) {
    if (
      status === EgressStatus.EGRESS_ACTIVE ||
      status === EgressStatus.EGRESS_ENDING
    ) {
      return LiveKitRecordingStatus.ACTIVE;
    }
    if (status === EgressStatus.EGRESS_COMPLETE) {
      return LiveKitRecordingStatus.COMPLETED;
    }
    if (
      status === EgressStatus.EGRESS_FAILED ||
      status === EgressStatus.EGRESS_ABORTED ||
      status === EgressStatus.EGRESS_LIMIT_REACHED
    ) {
      return LiveKitRecordingStatus.FAILED;
    }
    return LiveKitRecordingStatus.STARTING;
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
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      value,
    );
  }

  private eventDate(event: WebhookEvent) {
    return this.timestampDate(event.createdAt, new Date());
  }

  private optionalTimestampDate(value: bigint) {
    return value > 0n ? this.timestampDate(value) : null;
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
