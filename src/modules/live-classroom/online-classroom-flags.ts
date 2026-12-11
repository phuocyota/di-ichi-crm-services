/** Chỉ bật bằng giá trị true tường minh; thiếu hoặc sai giá trị luôn OFF. */
export const ONLINE_CLASSROOM_FLAGS = [
  'ONLINE_SESSION_LIFECYCLE_ENABLED',
  'ONLINE_KICK_BAN_ENABLED',
  'ONLINE_WEBHOOK_EVENT_LOG_ENABLED',
  'ONLINE_RECONCILE_ENABLED',
  'ONLINE_ATTENDANCE_COMPUTE_ENABLED',
  'ONLINE_ATTENDANCE_AUTO_APPLY',
  'ONLINE_WAITING_ROOM_ENABLED',
  'ONLINE_CLASSROOM_TOOLS_ENABLED',
  'ONLINE_BREAKOUT_ENABLED',
] as const;
export function onlineFlag(
  name: (typeof ONLINE_CLASSROOM_FLAGS)[number],
): boolean {
  return process.env[name]?.trim().toLowerCase() === 'true';
}
export function onlineReconcileDryRun(): boolean {
  return process.env.ONLINE_RECONCILE_DRY_RUN?.trim().toLowerCase() !== 'false';
}

export function onlineManagedEnabled(): boolean {
  return (
    onlineFlag('ONLINE_SESSION_LIFECYCLE_ENABLED') ||
    onlineFlag('ONLINE_KICK_BAN_ENABLED')
  );
}
