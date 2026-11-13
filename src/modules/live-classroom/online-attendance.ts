/**
 * S4-02 — Thuật toán điểm danh online (PLAN §10.1–10.3), hàm thuần.
 *
 * Không truy cập DB, không đọc feature flag, không ghi điểm danh. Việc đọc
 * `livekit_participant_session`, lưu `online_session_participant` và cờ
 * `ONLINE_ATTENDANCE_COMPUTE_ENABLED` thuộc service sau này.
 * Kết quả chỉ phụ thuộc input (idempotent, không phụ thuộc thứ tự hàng).
 */

export type ComputedAttendanceStatus = 'present' | 'late' | 'absent';

export interface AttendanceThresholds {
  /** Tỉ lệ thời lượng có mặt tối thiểu trên |W|, trong (0, 1]. */
  minRatio: number;
  /** Số giây được phép vào muộn mà vẫn tính `present`. */
  lateGraceSeconds: number;
}

export const DEFAULT_ATTENDANCE_THRESHOLDS: Readonly<AttendanceThresholds> =
  Object.freeze({ minRatio: 0.5, lateGraceSeconds: 10 * 60 });

export interface AttendanceWindowInput {
  sessionStartedAt: Date | null;
  /** NULL khi buổi chưa kết thúc (tính tạm). */
  sessionEndedAt: Date | null;
  scheduleStartAt: Date;
  scheduleEndAt: Date;
  /** Thời điểm tính; dùng làm `now` khi buổi chưa kết thúc. */
  asOf: Date;
}

export interface AttendanceWindow {
  start: number;
  end: number;
  /** true khi buổi đã kết thúc: kết nối mở được chốt tại `sessionEndedAt`. */
  final: boolean;
}

export interface AttendanceConnection {
  joinedAt: Date;
  leftAt: Date | null;
}

export interface ParticipantAttendance {
  presentSeconds: number;
  connectionCount: number;
  firstJoinedAt: Date | null;
  lastLeftAt: Date | null;
  lateSeconds: number;
  computedStatus: ComputedAttendanceStatus;
}

const ms = (value: Date | null | undefined): number =>
  value instanceof Date ? value.getTime() : NaN;

export function thresholdsFromSettings(settings: {
  attendanceMinRatio: number;
  attendanceLateGraceMinutes: number;
}): AttendanceThresholds {
  return assertThresholds({
    minRatio: settings.attendanceMinRatio,
    lateGraceSeconds: settings.attendanceLateGraceMinutes * 60,
  });
}

export function assertThresholds(
  thresholds: AttendanceThresholds,
): AttendanceThresholds {
  const { minRatio, lateGraceSeconds } = thresholds;
  if (!Number.isFinite(minRatio) || minRatio <= 0 || minRatio > 1)
    throw new RangeError('minRatio phải trong khoảng (0, 1]');
  if (!Number.isFinite(lateGraceSeconds) || lateGraceSeconds < 0)
    throw new RangeError('lateGraceSeconds phải là số không âm');
  return thresholds;
}

/**
 * W = [max(session.started_at, schedule.start_at), min(session.ended_at, schedule.end_at)].
 * Buổi chưa kết thúc dùng `asOf` thay cho `session.ended_at`.
 * Trả null khi chưa start hoặc dữ liệu thời gian không hợp lệ.
 */
export function computeAttendanceWindow(
  input: AttendanceWindowInput,
): AttendanceWindow | null {
  const started = ms(input.sessionStartedAt);
  const scheduleStart = ms(input.scheduleStartAt);
  const scheduleEnd = ms(input.scheduleEndAt);
  const final = input.sessionEndedAt != null;
  const ended = final ? ms(input.sessionEndedAt) : ms(input.asOf);
  if (![started, scheduleStart, scheduleEnd, ended].every(Number.isFinite))
    return null;
  return {
    start: Math.max(started, scheduleStart),
    end: Math.min(ended, scheduleEnd),
    final,
  };
}

/**
 * Tính cho một người dùng (PLAN §10.2–10.3). Kết nối mở được đóng tại
 * `window.end` (đã là `session.ended_at` khi chốt, `asOf` khi tạm tính,
 * và không vượt `schedule.end_at`). Khoảng được cắt theo W rồi hợp để
 * không cộng trùng reconnect hoặc nhiều thiết bị.
 */
export function computeParticipantAttendance(
  window: AttendanceWindow | null,
  connections: readonly AttendanceConnection[],
  thresholds: AttendanceThresholds = DEFAULT_ATTENDANCE_THRESHOLDS,
): ParticipantAttendance {
  assertThresholds(thresholds);
  const result: ParticipantAttendance = {
    presentSeconds: 0,
    connectionCount: connections.length,
    firstJoinedAt: null,
    lastLeftAt: null,
    lateSeconds: 0,
    computedStatus: 'absent',
  };
  if (!window || window.end <= window.start) return result;

  const clipped: Array<[number, number]> = [];
  for (const connection of connections) {
    const joined = ms(connection.joinedAt);
    const left = connection.leftAt == null ? window.end : ms(connection.leftAt);
    if (!Number.isFinite(joined) || !Number.isFinite(left)) continue;
    const from = Math.max(joined, window.start);
    const to = Math.min(left, window.end);
    if (to > from) clipped.push([from, to]);
  }
  if (clipped.length === 0) return result;

  clipped.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const merged: Array<[number, number]> = [];
  for (const [from, to] of clipped) {
    const last = merged[merged.length - 1];
    if (last && from <= last[1]) last[1] = Math.max(last[1], to);
    else merged.push([from, to]);
  }

  const presentMs = merged.reduce((sum, [from, to]) => sum + (to - from), 0);
  const first = merged[0][0];
  const lastLeft = merged[merged.length - 1][1];
  result.presentSeconds = Math.floor(presentMs / 1000);
  result.firstJoinedAt = new Date(first);
  result.lastLeftAt = new Date(lastLeft);
  result.lateSeconds = Math.max(0, Math.floor((first - window.start) / 1000));

  const ratio = presentMs / (window.end - window.start);
  if (ratio >= thresholds.minRatio)
    result.computedStatus =
      result.lateSeconds > thresholds.lateGraceSeconds ? 'late' : 'present';
  return result;
}

/** Gộp theo `userId` (PLAN §10.1) rồi tính cho từng người. */
export function computeSessionAttendance<
  T extends AttendanceConnection & { userId: string },
>(
  window: AttendanceWindow | null,
  rows: readonly T[],
  thresholds: AttendanceThresholds = DEFAULT_ATTENDANCE_THRESHOLDS,
): Map<string, ParticipantAttendance> {
  const byUser = new Map<string, T[]>();
  for (const row of rows) {
    const list = byUser.get(row.userId);
    if (list) list.push(row);
    else byUser.set(row.userId, [row]);
  }
  const output = new Map<string, ParticipantAttendance>();
  for (const userId of [...byUser.keys()].sort())
    output.set(
      userId,
      computeParticipantAttendance(window, byUser.get(userId)!, thresholds),
    );
  return output;
}
