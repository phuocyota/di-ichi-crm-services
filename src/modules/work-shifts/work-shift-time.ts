/** Ca làm và chấm công dùng giờ Việt Nam (+07:00, không có giờ mùa hè). */
const VN_OFFSET_MS = 7 * 3600000;
/** Nhân viên được tự check-in sớm tối đa 30 phút trước giờ bắt đầu ca. */
export const SELF_CHECK_IN_EARLY_MS = 30 * 60000;

/** Ngày `YYYY-MM-DD` theo giờ Việt Nam của một mốc thời gian (ms). */
export const vnDate = (ms: number) =>
  new Date(ms + VN_OFFSET_MS).toISOString().slice(0, 10);

/** Mốc thời gian (ms) của ngày `YYYY-MM-DD` và giờ `HH:mm` theo giờ Việt Nam. */
export const vnTimestamp = (date: string, time: string) =>
  Date.parse(`${date}T${time}:00+07:00`);

/** Lý do check-in muộn / check-out sớm tối đa 500 ký tự. */
export const ATTENDANCE_REASON_MAX = 500;
const MINUTE_MS = 60000;

/** Mốc bắt đầu/kết thúc ca (ms); ca qua đêm (giờ kết thúc ≤ giờ bắt đầu) kết thúc ngày hôm sau. */
export const shiftBounds = (assignment: {
  date: string;
  start: string;
  end: string;
}) => {
  const start = vnTimestamp(assignment.date, assignment.start);
  let end = vnTimestamp(assignment.date, assignment.end);
  if (end <= start) end += 24 * 60 * MINUTE_MS;
  return { start, end };
};

/** Số phút check-in sau giờ bắt đầu ca (làm tròn xuống, cùng công thức "Muộn" của HRM). */
export const lateCheckInMinutes = (
  assignment: { date: string; start: string; end: string },
  at: number,
) => Math.max(0, Math.floor((at - shiftBounds(assignment).start) / MINUTE_MS));

/** Số phút check-out trước giờ kết thúc ca (làm tròn lên, cùng công thức "Sớm" của HRM). */
export const earlyCheckOutMinutes = (
  assignment: { date: string; start: string; end: string },
  at: number,
) => Math.max(0, Math.ceil((shiftBounds(assignment).end - at) / MINUTE_MS));

/** Khoảng thời gian nhân viên được tự check-in một ca: từ 30 phút trước giờ bắt đầu đến giờ kết thúc. */
export const selfCheckInWindow = (assignment: {
  date: string;
  start: string;
  end: string;
}) => ({
  open: vnTimestamp(assignment.date, assignment.start) - SELF_CHECK_IN_EARLY_MS,
  close: vnTimestamp(assignment.date, assignment.end),
});
