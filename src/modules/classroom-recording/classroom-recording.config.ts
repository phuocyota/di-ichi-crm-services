import { isAbsolute, resolve } from 'node:path';

export const CLASSROOM_RECORDING_LAYOUTS = ['speaker', 'grid'] as const;

export interface ClassroomRecordingConfig {
  enabled: boolean;
  /** Thư mục gốc trong container Egress (Egress ghi file vào đây). */
  egressRoot: string;
  /** Cùng thư mục đó, nhìn từ máy chạy CRM (CRM đọc file để phát/tải). */
  localRoot: string;
  layout: (typeof CLASSROOM_RECORDING_LAYOUTS)[number];
  /** Quá thời gian này bản ghi giữ chỗ chưa có egress thì đánh dấu lỗi. */
  startTimeoutMs: number;
  playbackTtlSeconds: number;
  /** Không cho bắt đầu khi thư mục lưu còn ít hơn số byte này. */
  minFreeBytes: number;
}

const text = (env: NodeJS.ProcessEnv, name: string) => env[name]?.trim() ?? '';

function num(env: NodeJS.ProcessEnv, name: string, fallback: number) {
  const raw = text(env, name);
  if (!raw) return fallback;
  const value = Number(raw);
  return Number.isFinite(value) && value >= 0 ? value : fallback;
}

/** Thư mục gốc của repo (src/modules/classroom-recording hoặc dist/... -> ../../..). */
const projectRoot = resolve(__dirname, '..', '..', '..');

/**
 * Cấu hình ghi hình lớp học. Chỉ bật bằng CLASSROOM_RECORDING_ENABLED=true (giống cờ online khác):
 * cần LiveKit Egress mount đúng thư mục lưu trước khi bật.
 */
export function classroomRecordingConfig(
  env: NodeJS.ProcessEnv = process.env,
): ClassroomRecordingConfig {
  const layout = text(env, 'CLASSROOM_RECORDING_LAYOUT');
  const egressRoot = text(env, 'CLASSROOM_RECORDING_EGRESS_ROOT');
  return {
    enabled:
      (env.CLASSROOM_RECORDING_ENABLED ?? 'true').trim().toLowerCase() === 'true',
    egressRoot: egressRoot && isAbsolute(egressRoot) ? egressRoot : '/out',
    localRoot: resolve(
      projectRoot,
      text(env, 'CLASSROOM_RECORDING_LOCAL_ROOT') || 'uploads/recordings',
    ),
    layout: (CLASSROOM_RECORDING_LAYOUTS as readonly string[]).includes(layout)
      ? (layout as ClassroomRecordingConfig['layout'])
      : 'speaker',
    startTimeoutMs:
      num(env, 'CLASSROOM_RECORDING_START_TIMEOUT_SECONDS', 120) * 1000,
    playbackTtlSeconds: Math.max(
      30,
      num(env, 'CLASSROOM_RECORDING_PLAYBACK_TTL_SECONDS', 300),
    ),
    minFreeBytes: num(env, 'CLASSROOM_RECORDING_MIN_FREE_GB', 5) * 1024 ** 3,
  };
}

/** Đường dẫn tương đối của file: classrooms/<scheduleId>/<recordingId>.mp4 */
export const recordingFilePath = (scheduleId: string, recordingId: string) =>
  `classrooms/${scheduleId}/${recordingId}.mp4`;
