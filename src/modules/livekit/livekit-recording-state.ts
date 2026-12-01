import { EgressStatus, type EgressInfo } from 'livekit-server-sdk';
import type { LiveKitRecordingEntity } from './livekit-recording.entity';
import { LiveKitRecordingStatus } from './livekit.enum';

const RANK: Record<LiveKitRecordingStatus, number> = {
  [LiveKitRecordingStatus.STARTING]: 0,
  [LiveKitRecordingStatus.ACTIVE]: 1,
  [LiveKitRecordingStatus.COMPLETED]: 2,
  [LiveKitRecordingStatus.FAILED]: 2,
};

export const LIVE_RECORDING_STATUSES = [
  LiveKitRecordingStatus.STARTING,
  LiveKitRecordingStatus.ACTIVE,
];

export const isLiveRecording = (status: LiveKitRecordingStatus) =>
  LIVE_RECORDING_STATUSES.includes(status);

const UUID =
  /([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.mp4$/i;

/** Id bản ghi giữ chỗ, lấy từ tên file `<recordingId>.mp4` mà CRM đặt khi gọi Egress. */
export function recordingIdFromEgress(egress: EgressInfo): string | null {
  const request = egress.request;
  const requested =
    request?.case === 'roomComposite'
      ? (request.value.fileOutputs[0]?.filepath ??
        (request.value.output?.case === 'file'
          ? request.value.output.value.filepath
          : undefined))
      : undefined;
  const name = egress.fileResults[0]?.filename || requested || '';
  return UUID.exec(name)?.[1]?.toLowerCase() ?? null;
}

function status(egress: EgressInfo): LiveKitRecordingStatus | null {
  const fileReady = Number(egress.fileResults[0]?.size ?? 0n) > 0;
  switch (egress.status) {
    case EgressStatus.EGRESS_STARTING:
      return LiveKitRecordingStatus.STARTING;
    case EgressStatus.EGRESS_ACTIVE:
    case EgressStatus.EGRESS_ENDING:
      return LiveKitRecordingStatus.ACTIVE;
    case EgressStatus.EGRESS_COMPLETE:
      return LiveKitRecordingStatus.COMPLETED;
    // Hết giới hạn thời lượng nhưng file đã ghi được vẫn xem là hoàn tất.
    case EgressStatus.EGRESS_LIMIT_REACHED:
      return fileReady
        ? LiveKitRecordingStatus.COMPLETED
        : LiveKitRecordingStatus.FAILED;
    case EgressStatus.EGRESS_FAILED:
    case EgressStatus.EGRESS_ABORTED:
      return LiveKitRecordingStatus.FAILED;
    default:
      return null;
  }
}

/** Thời điểm nano giây của LiveKit sang Date; 0 → null. */
export function egressDate(value: bigint | undefined): Date | null {
  if (!value || value <= 0n) return null;
  return new Date(Number(value / 1_000_000n));
}

/**
 * Áp trạng thái egress vào bản ghi. Chỉ đi tiến (webhook có thể đến không theo thứ tự);
 * bản ghi đã kết thúc không bị đổi lại. Trả về true khi có thay đổi.
 */
export function applyEgressInfo(
  recording: LiveKitRecordingEntity,
  egress: EgressInfo,
): boolean {
  const next = status(egress);
  if (!next) return false;
  if (RANK[recording.status] >= RANK[LiveKitRecordingStatus.COMPLETED])
    return false;
  if (RANK[next] < RANK[recording.status]) return false;
  recording.status = next;
  recording.startedAt = egressDate(egress.startedAt) ?? recording.startedAt;
  const endedAt = egressDate(egress.endedAt);
  if (endedAt) recording.endedAt = endedAt;
  if (
    recording.startedAt &&
    recording.endedAt &&
    recording.endedAt < recording.startedAt
  )
    recording.endedAt = recording.startedAt;
  const file = egress.fileResults[0];
  if (file) {
    recording.outputUrl = file.location || file.filename || recording.outputUrl;
    if (file.size > 0n) recording.sizeBytes = String(file.size);
    if (file.duration > 0n)
      recording.durationMs = String(file.duration / 1_000_000n);
  } else {
    recording.outputUrl =
      egress.segmentResults[0]?.playlistLocation ||
      egress.manifestLocation ||
      recording.outputUrl;
  }
  recording.errorMessage =
    next === LiveKitRecordingStatus.FAILED
      ? egress.error || recording.errorMessage || 'Ghi hình thất bại'
      : null;
  return true;
}
