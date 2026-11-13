import { randomUUID } from 'node:crypto';
import { LiveKitSessionEntity } from './livekit-session.entity';
import { LiveKitSessionStatus } from './livekit.enum';

export const STARTING_LEASE_MS = 60000;
export const CLEANUP_CLAIM_MS = 30000;
export interface RoomGeneration {
  generation: string;
  roomName: string;
  roomSid: string | null;
}
export interface RoomLaunch extends RoomGeneration {
  state: 'starting' | 'started' | 'failed' | 'retired';
  attempt: string;
  at: number;
}
export interface CleanupIntent extends RoomGeneration {
  id: string;
  claim?: { token: string; until: number };
  retryAt?: number;
}
const uuid =
  '[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}';
const roomPattern = new RegExp(`^schedule-(${uuid})(?:-g-(${uuid}))?$`, 'i');
export function parseOnlineRoom(name: string) {
  const match = roomPattern.exec(name);
  return match ? { scheduleId: match[1], generation: match[2] ?? null } : null;
}
export function legacyRoomName(scheduleId: string) {
  return `schedule-${scheduleId}`;
}
export function generationRoomName(scheduleId: string, generation: string) {
  return `schedule-${scheduleId}-g-${generation}`;
}
export function launchOf(
  session: LiveKitSessionEntity,
): RoomLaunch | undefined {
  return session.metadata?.launch as RoomLaunch | undefined;
}
export function liveStartingLease(
  launch: RoomLaunch | undefined,
  now = Date.now(),
) {
  return (
    launch?.state === 'starting' &&
    Number.isFinite(launch.at) &&
    launch.at - now <= STARTING_LEASE_MS &&
    now - launch.at < STARTING_LEASE_MS
  );
}
export function intentsOf(session: LiveKitSessionEntity): CleanupIntent[] {
  return (
    (session.metadata?.cleanupIntents as CleanupIntent[] | undefined) ?? []
  );
}
export function retiredOf(session: LiveKitSessionEntity): RoomGeneration[] {
  return (session.metadata?.retiredRooms as RoomGeneration[] | undefined) ?? [];
}
export function writeIntents(
  session: LiveKitSessionEntity,
  intents: CleanupIntent[],
) {
  session.metadata = {
    ...session.metadata,
    cleanupIntents: intents,
    cleanupPending: intents.length > 0,
  };
}
/** Chỉ tên generation bất biến mới được dùng cho DELETE theo tên của LiveKit. */
export function ownsGenerationName(
  session: LiveKitSessionEntity,
  target: RoomGeneration,
) {
  return (
    target.roomName ===
    generationRoomName(session.scheduleId, target.generation)
  );
}
export function enqueueCleanup(
  session: LiveKitSessionEntity,
  target: RoomGeneration,
): CleanupIntent {
  const intents = intentsOf(session);
  // Intent đang claim không được tái sử dụng: new intent phải sống qua old ACK.
  const pending = intents.find(
    (v) =>
      v.generation === target.generation &&
      v.roomName === target.roomName &&
      v.roomSid === target.roomSid &&
      !v.claim,
  );
  if (pending) return pending;
  const intent: CleanupIntent = {
    generation: target.generation,
    roomName: target.roomName,
    roomSid: target.roomSid,
    id: randomUUID(),
  };
  writeIntents(session, [...intents, intent]);
  return intent;
}
export function retireRoom(
  session: LiveKitSessionEntity,
  launch = launchOf(session),
) {
  if (!launch?.generation || !ownsGenerationName(session, launch)) return;
  const target: RoomGeneration = {
    generation: launch.generation,
    roomName: launch.roomName,
    roomSid:
      session.roomName === launch.roomName
        ? (session.livekitRoomSid ?? launch.roomSid)
        : launch.roomSid,
  };
  const retired = retiredOf(session).filter(
    (v) => v.generation !== target.generation,
  );
  session.metadata = {
    ...session.metadata,
    retiredRooms: [...retired, target],
  };
  if (launchOf(session)?.generation === launch.generation) {
    session.metadata.launch = { ...launch, state: 'retired' };
    if (!session.finalizedAt) {
      session.status = LiveKitSessionStatus.ENDED;
      session.endedAt ??= new Date();
      session.endedReason = 'room_empty';
    }
  }
  return enqueueCleanup(session, target);
}
export function deletableGeneration(
  session: LiveKitSessionEntity,
  intent: RoomGeneration,
) {
  if (intent.generation === 'legacy') {
    return (
      intent.roomName === legacyRoomName(session.scheduleId) &&
      (!!session.finalizedAt || session.roomName !== intent.roomName)
    );
  }
  if (!ownsGenerationName(session, intent)) return false;
  const current = launchOf(session);
  // Fail closed cả khi dữ liệu bị lệch: current active name tuyệt đối không bị DELETE.
  if (
    session.roomName === intent.roomName &&
    !session.finalizedAt &&
    (session.status === LiveKitSessionStatus.ACTIVE ||
      current?.state !== 'retired')
  )
    return false;
  return retiredOf(session).some(
    (v) => v.generation === intent.generation && v.roomName === intent.roomName,
  );
}
export function roomStateSignature(session: LiveKitSessionEntity) {
  const launch = launchOf(session);
  return JSON.stringify([
    session.roomName,
    session.livekitRoomSid,
    session.status,
    session.finalizedAt,
    launch?.generation,
    launch?.attempt,
    launch?.state,
  ]);
}

/** Clock skew vượt lease: giữ observation để operator review, tuyệt đối không DELETE. */
export function invalidLaunchClock(
  session: LiveKitSessionEntity,
  now = Date.now(),
) {
  const launch = launchOf(session);
  return (
    !!launch &&
    (session.metadata?.launchQuarantine === true ||
      (launch.state === 'starting' &&
        (!Number.isFinite(launch.at) || launch.at - now > STARTING_LEASE_MS)))
  );
}
export function quarantineLaunch(session: LiveKitSessionEntity) {
  session.metadata = {
    ...session.metadata,
    launchQuarantine: true,
    reconcilePending: false,
  };
}
