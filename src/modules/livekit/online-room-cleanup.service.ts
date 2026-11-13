import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { BaseService } from 'src/common/sql/base.service';
import { LiveKitSessionEntity } from './livekit-session.entity';
import { LiveKitSessionStoreService } from './livekit-session-store.service';
import { LiveKitService } from './livekit.service';
import { LiveKitSessionStatus } from './livekit.enum';
import {
  CLEANUP_CLAIM_MS,
  CleanupIntent,
  deletableGeneration,
  enqueueCleanup,
  intentsOf,
  legacyRoomName,
  invalidLaunchClock,
  quarantineLaunch,
  launchOf,
  liveStartingLease,
  retireRoom,
  roomStateSignature,
  writeIntents,
} from './online-room-state';

@Injectable()
export class OnlineRoomCleanupService
  extends BaseService
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(OnlineRoomCleanupService.name);
  private timer?: ReturnType<typeof setInterval>;
  private running = false;
  constructor(
    private readonly store: LiveKitSessionStoreService,
    private readonly livekit: LiveKitService,
  ) {
    super();
  }
  onModuleInit() {
    this.timer = setInterval(() => {
      void this.retryPending();
    }, 30000);
    this.timer.unref();
  }
  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  async quarantineInvalidClock(scheduleId: string): Promise<boolean> {
    return (
      (await this.store.withExistingLockedSession(
        scheduleId,
        async (m, session) => {
          if (session.metadata?.launchQuarantine === true) return true;
          if (!invalidLaunchClock(session)) return false;
          quarantineLaunch(session);
          await m.save(session);
          this.logger.warn(
            `Quarantine clock session ${session.id}; cần operator review`,
          );
          return true;
        },
      )) ?? false
    );
  }

  async claim(
    scheduleId: string,
    intentId?: string,
    ignoreDelay = false,
  ): Promise<CleanupIntent | undefined> {
    if (await this.quarantineInvalidClock(scheduleId)) return;
    return this.store.withExistingLockedSession(
      scheduleId,
      async (m, session) => {
        const pending = intentsOf(session);
        const invalid = pending.filter((v) => !deletableGeneration(session, v));
        const intents = pending.filter((v) => deletableGeneration(session, v));
        if (invalid.length) {
          session.metadata = {
            ...session.metadata,
            quarantinedRooms: [
              ...((session.metadata?.quarantinedRooms as
                CleanupIntent[] | undefined) ?? []),
              ...invalid,
            ],
          };
          writeIntents(session, intents);
          await m.save(session);
          this.logger.warn(
            `Quarantine ${invalid.length} intent không hợp lệ của ${scheduleId}`,
          );
        }
        const intent = intents.find(
          (v) =>
            (!intentId || v.id === intentId) &&
            (!v.claim || v.claim.until <= Date.now()) &&
            (ignoreDelay || (v.retryAt ?? 0) <= Date.now()) &&
            deletableGeneration(session, v),
        );
        if (!intent) return;
        intent.claim = {
          token: randomUUID(),
          until: Date.now() + CLEANUP_CLAIM_MS,
        };
        writeIntents(session, intents);
        await m.save(session);
        return structuredClone(intent);
      },
    );
  }

  async acknowledge(scheduleId: string, claimed: CleanupIntent) {
    await this.store.withExistingLockedSession(
      scheduleId,
      async (m, session) => {
        const intents = intentsOf(session);
        const exact = intents.find(
          (v) =>
            v.id === claimed.id &&
            v.generation === claimed.generation &&
            v.roomName === claimed.roomName &&
            v.claim?.token === claimed.claim?.token,
        );
        if (!exact) return;
        writeIntents(
          session,
          intents.filter((v) => v.id !== exact.id),
        );
        await m.save(session);
      },
    );
  }

  async process(scheduleId: string, intentId?: string, propagate = false) {
    this.store.assertTransportSafe();
    const claimed = await this.claim(scheduleId, intentId, propagate);
    if (!claimed) return false;
    try {
      // Connection của phase claim đã được release trước transport.
      const room = await this.livekit.findRoom(claimed.roomName);
      const allowed = await this.store.withExistingLockedSession(
        scheduleId,
        async (m, session) => {
          const exact = intentsOf(session).find(
            (v) =>
              v.id === claimed.id && v.claim?.token === claimed.claim?.token,
          );
          if (!exact || !deletableGeneration(session, exact)) return false;
          if (room && exact.roomSid && exact.roomSid !== room.sid) {
            // SID thay đổi: old claim không xóa theo lookup cũ; tạo intent riêng.
            enqueueCleanup(session, { ...claimed, roomSid: room.sid });
            await m.save(session);
            return false;
          }
          return true;
        },
      );
      if (!allowed) {
        await this.acknowledge(scheduleId, claimed);
        return false;
      }
      if (room) await this.livekit.deleteRoom(claimed.roomName);
      // Chỉ generation đã retire, tên không bao giờ tái dùng bởi Start.
      await this.acknowledge(scheduleId, claimed);
      return true;
    } catch (error) {
      await this.store
        .withExistingLockedSession(scheduleId, async (m, session) => {
          const intents = intentsOf(session);
          const exact = intents.find(
            (v) =>
              v.id === claimed.id && v.claim?.token === claimed.claim?.token,
          );
          if (exact) {
            delete exact.claim;
            exact.retryAt = Date.now() + 1000;
            writeIntents(session, intents);
            await m.save(session);
          }
        })
        .catch(() => undefined);
      if (propagate) throw error;
      this.logger.warn(`Chờ thử lại cleanup session ${scheduleId}`);
      return false;
    }
  }

  /** Đối soát hẹp các observation đã ghi, không quét Room lạ/attendance Sprint4. */
  async reconcileObserved(scheduleId: string) {
    if (await this.quarantineInvalidClock(scheduleId)) return;
    const snapshot = await this.store.phase((m) =>
      m.getRepository(LiveKitSessionEntity).findOneBy({ scheduleId }),
    );
    if (!snapshot?.metadata?.reconcilePending) return;
    const room = await this.livekit.findRoom(snapshot.roomName);
    await this.store.withExistingLockedSession(
      scheduleId,
      async (m, session) => {
        if (roomStateSignature(session) !== roomStateSignature(snapshot))
          return;
        const launch = launchOf(session);
        if (
          launch &&
          !session.finalizedAt &&
          session.status !== LiveKitSessionStatus.ACTIVE &&
          liveStartingLease(launch)
        )
          return;
        if (
          launch &&
          (!room ||
            session.finalizedAt ||
            (session.status === LiveKitSessionStatus.ACTIVE &&
              room.sid !== session.livekitRoomSid) ||
            (launch.state === 'starting' && !liveStartingLease(launch)))
        )
          retireRoom(session);
        session.metadata = { ...session.metadata, reconcilePending: false };
        await m.save(session);
      },
    );
  }

  async retryPending() {
    if (this.running) return;
    this.running = true;
    try {
      const pending = await this.store.phase((m) =>
        m
          .getRepository(LiveKitSessionEntity)
          .createQueryBuilder('s')
          .where(
            "COALESCE(s.metadata ->> 'launchQuarantine', 'false') <> 'true'",
          )
          .andWhere(
            "(s.metadata ->> 'cleanupPending' = 'true' OR s.metadata ->> 'reconcilePending' = 'true' OR s.metadata ->> 'legacyCleanupRequired' = 'true')",
          )
          .orderBy(
            "COALESCE((s.metadata ->> 'cleanupCheckedAt')::bigint, 0)",
            'ASC',
          )
          .addOrderBy('s.id', 'ASC')
          .take(20)
          .getMany(),
      );
      for (const session of pending) {
        try {
          await this.store.withExistingLockedSession(
            session.scheduleId,
            async (m, current) => {
              if (current.metadata?.launchQuarantine === true) return;
              current.metadata = {
                ...current.metadata,
                cleanupCheckedAt: Date.now(),
              };
              await m.save(current);
            },
          );
          if (
            (session.metadata?.cleanupPending ||
              session.metadata?.legacyCleanupRequired) &&
            !intentsOf(session).length
          ) {
            await this.store.withExistingLockedSession(
              session.scheduleId,
              async (m, current) => {
                if (
                  (current.metadata?.cleanupPending ||
                    current.metadata?.legacyCleanupRequired) &&
                  !intentsOf(current).length
                ) {
                  // Nâng cấp marker cũ thành intent theo phòng, không chặn generation hiện tại.
                  if (current.metadata?.launchQuarantine === true) return;
                  current.metadata = {
                    ...current.metadata,
                    legacyCleanupRequired: false,
                  };
                  writeIntents(current, []);
                  const legacyName = legacyRoomName(current.scheduleId);
                  if (current.finalizedAt || current.roomName !== legacyName)
                    enqueueCleanup(current, {
                      generation: 'legacy',
                      roomName: legacyName,
                      roomSid:
                        current.roomName === legacyName
                          ? (current.livekitRoomSid ?? null)
                          : null,
                    });
                  await m.save(current);
                }
              },
            );
          }
          await this.reconcileObserved(session.scheduleId);
          // Snapshot IDs: intent mới trong DELETE chỉ được xử lý ở lượt sau.
          const fresh = await this.store.phase((m) =>
            m
              .getRepository(LiveKitSessionEntity)
              .findOneBy({ scheduleId: session.scheduleId }),
          );
          for (const intent of fresh ? intentsOf(fresh) : [])
            await this.process(session.scheduleId, intent.id);
        } catch {
          this.logger.warn(`Chưa xử lý được session ${session.id}`);
        }
      }
    } catch {
      this.logger.warn('Chưa đọc được hàng đợi cleanup LiveKit');
    } finally {
      this.running = false;
    }
  }
}
