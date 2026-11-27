import {
  earlyCheckOutMinutes,
  lateCheckInMinutes,
  shiftBounds,
} from './work-shift-time';

const morning = { date: '2026-11-23', start: '07:30', end: '13:30' };
const ms = (iso: string) => Date.parse(iso);

describe('Muộn/sớm so với giờ ca (cùng công thức HRM)', () => {
  it('check-in muộn tính từ đủ 1 phút sau giờ bắt đầu', () => {
    expect(lateCheckInMinutes(morning, ms('2026-11-23T07:00:00+07:00'))).toBe(
      0,
    );
    expect(lateCheckInMinutes(morning, ms('2026-11-23T07:30:59+07:00'))).toBe(
      0,
    );
    expect(lateCheckInMinutes(morning, ms('2026-11-23T07:31:00+07:00'))).toBe(
      1,
    );
    expect(lateCheckInMinutes(morning, ms('2026-11-23T08:15:30+07:00'))).toBe(
      45,
    );
  });
  it('check-out sớm làm tròn lên, đúng hoặc sau giờ kết thúc là 0', () => {
    expect(earlyCheckOutMinutes(morning, ms('2026-11-23T13:30:00+07:00'))).toBe(
      0,
    );
    expect(earlyCheckOutMinutes(morning, ms('2026-11-23T14:00:00+07:00'))).toBe(
      0,
    );
    expect(earlyCheckOutMinutes(morning, ms('2026-11-23T13:29:30+07:00'))).toBe(
      1,
    );
    expect(earlyCheckOutMinutes(morning, ms('2026-11-23T13:00:00+07:00'))).toBe(
      30,
    );
  });
  it('ca qua đêm kết thúc ngày hôm sau', () => {
    const night = { date: '2026-11-23', start: '22:00', end: '06:00' };
    expect(shiftBounds(night).end).toBe(ms('2026-11-24T06:00:00+07:00'));
    expect(earlyCheckOutMinutes(night, ms('2026-11-24T05:00:00+07:00'))).toBe(
      60,
    );
  });
});
