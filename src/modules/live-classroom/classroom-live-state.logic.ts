/**
 * Logic thuần (không DB, không I/O) cho công cụ lớp học: đồng hồ đếm ngược, xúc xắc,
 * vòng quay gọi tên và chia nhóm. Nguồn ngẫu nhiên được truyền vào để kiểm thử được.
 */
export type RandomInt = (maxExclusive: number) => number;

export interface LiveSettings {
  studentEffectsAllowed: boolean;
}

export interface TimerActivity {
  kind: 'timer';
  status: 'running' | 'paused' | 'finished';
  durationSec: number;
  endsAt: string | null;
  remainingSec: number;
  startedBy: string;
}
export interface DiceActivity {
  kind: 'dice';
  values: number[];
  rolledAt: string;
  rollId: string;
}
export interface WheelCandidate {
  userId: string;
  displayName: string;
}
export interface WheelActivity {
  kind: 'wheel';
  candidates: WheelCandidate[];
  pickedUserId: string;
  pickedName: string;
  excluded: string[];
  spunAt: string;
  spinId: string;
}
export type LiveActivity = TimerActivity | DiceActivity | WheelActivity;

export interface BreakoutRoom {
  id: string;
  name: string;
  userIds: string[];
}
export interface LiveBreakout {
  status: 'open';
  openedAt: string;
  endsAt: string | null;
  rooms: BreakoutRoom[];
  teacherRoomId: string | null;
  helpRequests: { roomId: string; userId: string; at: string }[];
}

export interface LiveState {
  scheduleId: string;
  version: number;
  serverNow: string;
  settings: LiveSettings;
  activity: LiveActivity | null;
  breakout: LiveBreakout | null;
}

/** Lỗi nghiệp vụ có thông điệp tiếng Việt, gateway chuyển thành WsException. */
export class LiveStateError extends Error {}

export const DEFAULT_SETTINGS: LiveSettings = { studentEffectsAllowed: true };
export const MAX_BREAKOUT_ROOMS = 20;
export const MIN_BREAKOUT_ROOMS = 2;
export const MAX_ROSTER = 60;
const MAX_HELP_REQUESTS = 50;

function fail(message: string): never {
  throw new LiveStateError(message);
}

function integerIn(value: unknown, min: number, max: number, message: string) {
  if (
    typeof value !== 'number' ||
    !Number.isInteger(value) ||
    value < min ||
    value > max
  )
    fail(message);
  return value;
}

function randomId(random: RandomInt) {
  return Array.from({ length: 12 }, () => random(36).toString(36)).join('');
}

/** Chuẩn hóa đồng hồ khi đọc: đã quá hạn thì báo kết thúc, tính lại số giây còn lại. */
export function normalizeActivity(
  activity: LiveActivity | null,
  now: Date,
): LiveActivity | null {
  if (!activity || activity.kind !== 'timer' || activity.status !== 'running')
    return activity;
  const remainingMs = new Date(activity.endsAt ?? 0).getTime() - now.getTime();
  if (remainingMs <= 0)
    return { ...activity, status: 'finished', remainingSec: 0 };
  return { ...activity, remainingSec: Math.ceil(remainingMs / 1000) };
}

export type TimerAction = 'start' | 'pause' | 'resume' | 'reset';

export function applyTimer(
  previous: LiveActivity | null,
  input: { action?: unknown; durationSec?: unknown },
  actorUserId: string,
  now: Date,
): TimerActivity {
  const current = normalizeActivity(previous, now);
  const timer = current?.kind === 'timer' ? current : null;
  switch (input.action) {
    case 'start': {
      const durationSec = integerIn(
        input.durationSec,
        5,
        3600,
        'Thời gian đếm ngược phải từ 5 giây đến 60 phút',
      );
      return {
        kind: 'timer',
        status: 'running',
        durationSec,
        endsAt: new Date(now.getTime() + durationSec * 1000).toISOString(),
        remainingSec: durationSec,
        startedBy: actorUserId,
      };
    }
    case 'pause':
      if (timer?.status !== 'running') fail('Đồng hồ không chạy');
      return { ...timer, status: 'paused', endsAt: null };
    case 'resume':
      if (timer?.status !== 'paused' || timer.remainingSec <= 0)
        fail('Đồng hồ không ở trạng thái tạm dừng');
      return {
        ...timer,
        status: 'running',
        endsAt: new Date(
          now.getTime() + timer.remainingSec * 1000,
        ).toISOString(),
      };
    case 'reset':
      if (!timer) fail('Chưa có đồng hồ đếm ngược');
      return {
        ...timer,
        status: 'paused',
        endsAt: null,
        remainingSec: timer.durationSec,
      };
    default:
      fail('Thao tác đồng hồ không hợp lệ');
  }
}

export function rollDice(
  count: unknown,
  random: RandomInt,
  now: Date,
): DiceActivity {
  const total = integerIn(count, 1, 3, 'Số xúc xắc phải từ 1 đến 3');
  return {
    kind: 'dice',
    values: Array.from({ length: total }, () => random(6) + 1),
    rolledAt: now.toISOString(),
    rollId: randomId(random),
  };
}

/**
 * Quay tên: ứng viên do server cung cấp (học sinh của lớp). `reset` xóa danh sách đã chọn rồi quay mới.
 * Tên được chọn luôn được ghi vào `excluded` để lần sau có thể loại.
 */
export function spinWheel(
  previous: LiveActivity | null,
  candidates: WheelCandidate[],
  options: { excludePicked?: unknown; reset?: unknown },
  random: RandomInt,
  now: Date,
): WheelActivity {
  const unique = [
    ...new Map(candidates.map((item) => [item.userId, item])).values(),
  ].slice(0, MAX_ROSTER);
  const valid = new Set(unique.map((item) => item.userId));
  const excluded =
    options.reset === true || previous?.kind !== 'wheel'
      ? []
      : previous.excluded.filter((id) => valid.has(id));
  const pool =
    options.excludePicked === true
      ? unique.filter((item) => !excluded.includes(item.userId))
      : unique;
  if (!pool.length) fail('Không còn học sinh để quay');
  const picked = pool[random(pool.length)];
  return {
    kind: 'wheel',
    candidates: unique,
    pickedUserId: picked.userId,
    pickedName: picked.displayName,
    excluded: [...new Set([...excluded, picked.userId])],
    spunAt: now.toISOString(),
    spinId: randomId(random),
  };
}

export function applySettings(
  previous: LiveSettings,
  input: { studentEffectsAllowed?: unknown },
): LiveSettings {
  if (typeof input.studentEffectsAllowed !== 'boolean')
    fail('Cài đặt hiệu ứng không hợp lệ');
  return { ...previous, studentEffectsAllowed: input.studentEffectsAllowed };
}

function shuffle<T>(items: T[], random: RandomInt) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = random(i + 1);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export interface BreakoutOpenInput {
  rooms?: unknown;
  mode?: unknown;
  assignments?: unknown;
  durationSec?: unknown;
}

/**
 * Mở chia nhóm. `rosterUserIds` là toàn bộ học sinh của lớp; `connectedUserIds` là học sinh đang online
 * (chế độ tự động chỉ chia học sinh đang online).
 */
export function openBreakout(
  previous: LiveBreakout | null,
  input: BreakoutOpenInput,
  rosterUserIds: string[],
  connectedUserIds: string[],
  random: RandomInt,
  now: Date,
): LiveBreakout {
  if (previous) fail('Lớp đang chia nhóm');
  if (
    !Array.isArray(input.rooms) ||
    input.rooms.length < MIN_BREAKOUT_ROOMS ||
    input.rooms.length > MAX_BREAKOUT_ROOMS
  )
    fail(`Số nhóm phải từ ${MIN_BREAKOUT_ROOMS} đến ${MAX_BREAKOUT_ROOMS}`);
  const rooms: BreakoutRoom[] = (input.rooms as unknown[]).map(
    (room, index) => {
      const name =
        room && typeof (room as { name?: unknown }).name === 'string'
          ? (room as { name: string }).name.trim()
          : '';
      if (!name || name.length > 40) fail('Tên nhóm phải từ 1 đến 40 ký tự');
      return { id: `r${index + 1}`, name, userIds: [] };
    },
  );
  const roster = new Set(rosterUserIds);
  if (input.mode === 'auto') {
    const students = shuffle(
      [...new Set(connectedUserIds)].filter((id) => roster.has(id)),
      random,
    );
    students.forEach((id, index) =>
      rooms[index % rooms.length].userIds.push(id),
    );
  } else if (input.mode === 'manual') {
    const assignments = input.assignments;
    if (
      !assignments ||
      typeof assignments !== 'object' ||
      Array.isArray(assignments)
    )
      fail('Danh sách phân nhóm không hợp lệ');
    const seen = new Set<string>();
    for (const [key, value] of Object.entries(assignments)) {
      const index = Number(key);
      if (!Number.isInteger(index) || !rooms[index] || !Array.isArray(value))
        fail('Danh sách phân nhóm không hợp lệ');
      for (const userId of value as unknown[]) {
        if (typeof userId !== 'string' || !roster.has(userId))
          fail('Học sinh không thuộc lớp học này');
        if (seen.has(userId)) fail('Một học sinh chỉ được ở một nhóm');
        seen.add(userId);
        rooms[index].userIds.push(userId);
      }
    }
  } else fail('Chế độ chia nhóm không hợp lệ');
  const durationSec =
    input.durationSec === undefined || input.durationSec === null
      ? null
      : integerIn(
          input.durationSec,
          60,
          7200,
          'Thời gian chia nhóm phải từ 1 đến 120 phút',
        );
  return {
    status: 'open',
    openedAt: now.toISOString(),
    endsAt: durationSec
      ? new Date(now.getTime() + durationSec * 1000).toISOString()
      : null,
    rooms,
    teacherRoomId: null,
    helpRequests: [],
  };
}

function requireBreakout(breakout: LiveBreakout | null): LiveBreakout {
  if (!breakout) fail('Lớp chưa chia nhóm');
  return breakout;
}

function requireRoom(breakout: LiveBreakout, roomId: unknown) {
  const room = breakout.rooms.find((item) => item.id === roomId);
  if (!room) fail('Không tìm thấy nhóm');
  return room;
}

/** Chuyển học sinh sang nhóm khác; `roomId = null` đưa về phòng chính. */
export function moveToRoom(
  previous: LiveBreakout | null,
  userId: unknown,
  roomId: unknown,
  rosterUserIds: string[],
): LiveBreakout {
  const breakout = requireBreakout(previous);
  if (typeof userId !== 'string' || !rosterUserIds.includes(userId))
    fail('Học sinh không thuộc lớp học này');
  if (roomId !== null) requireRoom(breakout, roomId);
  return {
    ...breakout,
    rooms: breakout.rooms.map((room) => ({
      ...room,
      userIds:
        room.id === roomId
          ? [...room.userIds.filter((id) => id !== userId), userId]
          : room.userIds.filter((id) => id !== userId),
    })),
    helpRequests: breakout.helpRequests.filter(
      (item) => item.userId !== userId,
    ),
  };
}

/** Giáo viên ghé một nhóm (`null` = phòng chính); yêu cầu trợ giúp của nhóm đó được xóa. */
export function visitRoom(
  previous: LiveBreakout | null,
  roomId: unknown,
): LiveBreakout {
  const breakout = requireBreakout(previous);
  if (roomId !== null) requireRoom(breakout, roomId);
  return {
    ...breakout,
    teacherRoomId: roomId as string | null,
    helpRequests: breakout.helpRequests.filter(
      (item) => item.roomId !== roomId,
    ),
  };
}

export function requestHelp(
  previous: LiveBreakout | null,
  userId: string,
  now: Date,
): LiveBreakout {
  const breakout = requireBreakout(previous);
  const room = breakout.rooms.find((item) => item.userIds.includes(userId));
  if (!room) fail('Bạn chưa ở trong nhóm nào');
  if (breakout.helpRequests.some((item) => item.userId === userId))
    return breakout;
  return {
    ...breakout,
    helpRequests: [
      ...breakout.helpRequests,
      { roomId: room.id, userId, at: now.toISOString() },
    ].slice(-MAX_HELP_REQUESTS),
  };
}

export function validateBroadcast(message: unknown) {
  const text = typeof message === 'string' ? message.trim() : '';
  if (!text || text.length > 300) fail('Tin nhắn phải từ 1 đến 300 ký tự');
  return text;
}
