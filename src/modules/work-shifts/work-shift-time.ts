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

/** Khoảng thời gian nhân viên được tự check-in một ca: từ 30 phút trước giờ bắt đầu đến giờ kết thúc. */
export const selfCheckInWindow = (assignment: {
  date: string;
  start: string;
  end: string;
}) => ({
  open: vnTimestamp(assignment.date, assignment.start) - SELF_CHECK_IN_EARLY_MS,
  close: vnTimestamp(assignment.date, assignment.end),
});
