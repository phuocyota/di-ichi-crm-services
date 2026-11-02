import { BadRequestException } from '@nestjs/common';

export interface ClassWeeklySlot {
  weekday: number;
  startTime: string;
  endTime: string;
}
export interface ClassSchedulePlan {
  repeatUntilEnd: boolean;
  startDate: string;
  endDate: string;
  weeklySchedule: ClassWeeklySlot[];
  sessions: Array<{ startAt: string; endAt: string }>;
}
export function buildClassSchedulePlan(
  slots: ClassWeeklySlot[],
  startDate: string,
  endDate: string,
  repeatUntilEnd: boolean,
): ClassSchedulePlan {
  const parse = (value: string) => {
    const date = new Date(value + 'T00:00:00Z');
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
      !Number.isFinite(date.getTime()) ||
      date.toISOString().slice(0, 10) !== value
    )
      throw new BadRequestException('Ngày lớp học không hợp lệ');
    return date.getTime();
  };
  const start = parse(startDate),
    end = parse(endDate);
  if (end < start || end - start > 3660 * 86400000)
    throw new BadRequestException(
      'Khoảng ngày dự kiến không hợp lệ (tối đa 10 năm)',
    );
  if (repeatUntilEnd && !slots.length)
    throw new BadRequestException('Nhập lịch tuần để lặp toàn khóa');
  const plan: ClassSchedulePlan = {
    repeatUntilEnd,
    startDate,
    endDate,
    weeklySchedule: slots,
    sessions: [],
  };
  if (!repeatUntilEnd) return plan;
  for (let date = start; date <= end; date += 86400000) {
    const day = new Date(date),
      iso = day.toISOString().slice(0, 10);
    for (const slot of slots
      .filter((s) => s.weekday === day.getUTCDay())
      .sort((a, b) => a.startTime.localeCompare(b.startTime))) {
      plan.sessions.push({
        startAt: new Date(
          `${iso}T${slot.startTime.slice(0, 5)}:00+07:00`,
        ).toISOString(),
        endAt: new Date(
          `${iso}T${slot.endTime.slice(0, 5)}:00+07:00`,
        ).toISOString(),
      });
      if (plan.sessions.length > 1040)
        throw new BadRequestException(
          'Lịch dự kiến tối đa 1040 buổi, vui lòng rút ngắn thời gian lớp',
        );
    }
  }
  if (!plan.sessions.length)
    throw new BadRequestException(
      'Không có buổi dự kiến khớp lịch tuần trong khoảng ngày của lớp',
    );
  return plan;
}
