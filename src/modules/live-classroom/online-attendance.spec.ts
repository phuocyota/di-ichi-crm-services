import {
  assertThresholds,
  computeAttendanceWindow,
  computeParticipantAttendance,
  computeSessionAttendance,
  DEFAULT_ATTENDANCE_THRESHOLDS,
  thresholdsFromSettings,
  type AttendanceWindow,
} from './online-attendance';

const T0 = Date.parse('2026-11-13T08:00:00.000Z');
const at = (minutes: number, seconds = 0) =>
  new Date(T0 + minutes * 60_000 + seconds * 1000);
const conn = (from: Date, to: Date | null) => ({ joinedAt: from, leftAt: to });

/** Lịch 08:00–09:00, giáo viên start 08:00, kết thúc 09:00 → |W| = 3600s. */
const finalWindow = computeAttendanceWindow({
  sessionStartedAt: at(0),
  sessionEndedAt: at(60),
  scheduleStartAt: at(0),
  scheduleEndAt: at(60),
  asOf: at(90),
})!;

describe('S4-02 computeAttendanceWindow', () => {
  it('W = [max(started, scheduleStart), min(ended, scheduleEnd)]', () => {
    expect(
      computeAttendanceWindow({
        sessionStartedAt: at(5),
        sessionEndedAt: at(70),
        scheduleStartAt: at(0),
        scheduleEndAt: at(60),
        asOf: at(80),
      }),
    ).toEqual({ start: at(5).getTime(), end: at(60).getTime(), final: true });
  });

  it('chưa kết thúc: dùng asOf làm điểm cuối tạm tính', () => {
    expect(
      computeAttendanceWindow({
        sessionStartedAt: at(0),
        sessionEndedAt: null,
        scheduleStartAt: at(0),
        scheduleEndAt: at(60),
        asOf: at(20),
      }),
    ).toEqual({ start: at(0).getTime(), end: at(20).getTime(), final: false });
  });

  it('chưa start hoặc thời gian hỏng → null', () => {
    const base = {
      sessionEndedAt: null,
      scheduleStartAt: at(0),
      scheduleEndAt: at(60),
      asOf: at(10),
    };
    expect(computeAttendanceWindow({ ...base, sessionStartedAt: null })).toBe(
      null,
    );
    expect(
      computeAttendanceWindow({
        ...base,
        sessionStartedAt: new Date(Number.NaN),
      }),
    ).toBe(null);
  });
});

describe('S4-02 computeParticipantAttendance', () => {
  it('không vào lớp → absent, mọi số liệu bằng 0', () => {
    expect(computeParticipantAttendance(finalWindow, [])).toEqual({
      presentSeconds: 0,
      connectionCount: 0,
      firstJoinedAt: null,
      lastLeftAt: null,
      lateSeconds: 0,
      computedStatus: 'absent',
    });
  });

  it('reconnect chồng lấn vài giây không bị cộng trùng', () => {
    const r = computeParticipantAttendance(finalWindow, [
      conn(at(0), at(30, 5)),
      conn(at(30), at(60)),
    ]);
    expect(r.presentSeconds).toBe(3600);
    expect(r.connectionCount).toBe(2);
    expect(r.computedStatus).toBe('present');
  });

  it('hai thiết bị cùng tài khoản: chỉ tính hợp khoảng', () => {
    const r = computeParticipantAttendance(finalWindow, [
      conn(at(10), at(40)),
      conn(at(15), at(35)), // nằm trọn trong khoảng trên
      conn(at(38), at(45)),
    ]);
    expect(r.presentSeconds).toBe(35 * 60);
    expect(r.firstJoinedAt).toEqual(at(10));
    expect(r.lastLeftAt).toEqual(at(45));
  });

  it('khoảng rời rạc cộng dồn, khoảng trống không tính', () => {
    const r = computeParticipantAttendance(finalWindow, [
      conn(at(0), at(10)),
      conn(at(20), at(30)),
    ]);
    expect(r.presentSeconds).toBe(20 * 60);
    expect(r.computedStatus).toBe('absent'); // 20/60 < 0.5
  });

  it('vào sớm và ở lại muộn: chỉ tính trong W', () => {
    const r = computeParticipantAttendance(finalWindow, [
      conn(at(-15), at(75)),
    ]);
    expect(r.presentSeconds).toBe(3600);
    expect(r.firstJoinedAt).toEqual(at(0));
    expect(r.lastLeftAt).toEqual(at(60));
    expect(r.lateSeconds).toBe(0);
  });

  it('kết nối hoàn toàn ngoài W bị bỏ nhưng vẫn đếm connection_count', () => {
    const r = computeParticipantAttendance(finalWindow, [
      conn(at(-20), at(-5)),
      conn(at(61), at(70)),
    ]);
    expect(r.presentSeconds).toBe(0);
    expect(r.connectionCount).toBe(2);
    expect(r.computedStatus).toBe('absent');
  });

  it('kết nối mở khi đã chốt: đóng tại session.ended_at', () => {
    const r = computeParticipantAttendance(finalWindow, [conn(at(0), null)]);
    expect(r.presentSeconds).toBe(3600);
    expect(r.lastLeftAt).toEqual(at(60));
  });

  it('kết nối mở khi tạm tính: đóng tại asOf', () => {
    const provisional: AttendanceWindow = computeAttendanceWindow({
      sessionStartedAt: at(0),
      sessionEndedAt: null,
      scheduleStartAt: at(0),
      scheduleEndAt: at(60),
      asOf: at(20),
    })!;
    const r = computeParticipantAttendance(provisional, [conn(at(5), null)]);
    expect(r.presentSeconds).toBe(15 * 60);
    expect(r.lastLeftAt).toEqual(at(20));
    expect(r.computedStatus).toBe('present'); // 15/20 ≥ 0.5, muộn 5 phút ≤ 10
  });

  it('muộn đúng ngưỡng vẫn present; quá ngưỡng 1 giây là late', () => {
    expect(
      computeParticipantAttendance(finalWindow, [conn(at(10), at(60))])
        .computedStatus,
    ).toBe('present');
    const late = computeParticipantAttendance(finalWindow, [
      conn(at(10, 1), at(60)),
    ]);
    expect(late.lateSeconds).toBe(601);
    expect(late.computedStatus).toBe('late');
  });

  it('tỉ lệ đúng minRatio là đủ; thiếu 1 giây là absent', () => {
    expect(
      computeParticipantAttendance(finalWindow, [conn(at(0), at(30))])
        .computedStatus,
    ).toBe('present');
    expect(
      computeParticipantAttendance(finalWindow, [conn(at(0), at(29, 59))])
        .computedStatus,
    ).toBe('absent');
  });

  it('vào muộn và thiếu thời lượng → absent (không phải late)', () => {
    expect(
      computeParticipantAttendance(finalWindow, [conn(at(40), at(60))])
        .computedStatus,
    ).toBe('absent');
  });

  it('dùng ngưỡng chi nhánh', () => {
    const strict = thresholdsFromSettings({
      attendanceMinRatio: 0.9,
      attendanceLateGraceMinutes: 0,
    });
    const r = computeParticipantAttendance(
      finalWindow,
      [conn(at(1), at(60))],
      strict,
    );
    expect(r.lateSeconds).toBe(60);
    expect(r.computedStatus).toBe('late');
  });

  it('W rỗng hoặc null → absent, không chia cho 0', () => {
    const empty: AttendanceWindow = {
      start: at(60).getTime(),
      end: at(60).getTime(),
      final: true,
    };
    expect(
      computeParticipantAttendance(empty, [conn(at(0), at(60))]).computedStatus,
    ).toBe('absent');
    expect(
      computeParticipantAttendance(null, [conn(at(0), at(60))]),
    ).toMatchObject({ presentSeconds: 0, connectionCount: 1 });
  });

  it('bỏ qua hàng có thời gian hỏng hoặc left < joined', () => {
    const r = computeParticipantAttendance(finalWindow, [
      conn(new Date(Number.NaN), at(30)),
      conn(at(40), at(35)),
      conn(at(0), at(30)),
    ]);
    expect(r.presentSeconds).toBe(1800);
    expect(r.connectionCount).toBe(3);
  });

  it('idempotent và không phụ thuộc thứ tự hàng; không sửa input', () => {
    const rows = [
      conn(at(30), at(60)),
      conn(at(0), at(20)),
      conn(at(10), at(35)),
    ];
    const snapshot = JSON.stringify(rows);
    const a = computeParticipantAttendance(finalWindow, rows);
    const b = computeParticipantAttendance(finalWindow, [...rows].reverse());
    const c = computeParticipantAttendance(finalWindow, rows);
    expect(b).toEqual(a);
    expect(c).toEqual(a);
    expect(JSON.stringify(rows)).toBe(snapshot);
    expect(a.presentSeconds).toBe(3600);
  });
});

describe('S4-02 computeSessionAttendance', () => {
  it('gộp theo userId và tính riêng từng người', () => {
    const result = computeSessionAttendance(finalWindow, [
      { userId: 'u2', ...conn(at(0), at(10)) },
      { userId: 'u1', ...conn(at(0), at(40)) },
      { userId: 'u2', ...conn(at(5), at(15)) },
    ]);
    expect([...result.keys()]).toEqual(['u1', 'u2']);
    expect(result.get('u1')).toMatchObject({
      presentSeconds: 2400,
      connectionCount: 1,
      computedStatus: 'present',
    });
    expect(result.get('u2')).toMatchObject({
      presentSeconds: 900,
      connectionCount: 2,
      computedStatus: 'absent',
    });
  });
});

describe('S4-02 thresholds', () => {
  it('mặc định 0.5 và 10 phút theo Q3', () => {
    expect(DEFAULT_ATTENDANCE_THRESHOLDS).toEqual({
      minRatio: 0.5,
      lateGraceSeconds: 600,
    });
    expect(
      thresholdsFromSettings({
        attendanceMinRatio: 0.5,
        attendanceLateGraceMinutes: 10,
      }),
    ).toEqual(DEFAULT_ATTENDANCE_THRESHOLDS);
  });

  it('từ chối ngưỡng ngoài khoảng', () => {
    for (const bad of [
      { minRatio: 0, lateGraceSeconds: 0 },
      { minRatio: 1.01, lateGraceSeconds: 0 },
      { minRatio: Number.NaN, lateGraceSeconds: 0 },
      { minRatio: 0.5, lateGraceSeconds: -1 },
      { minRatio: 0.5, lateGraceSeconds: Number.POSITIVE_INFINITY },
    ])
      expect(() => assertThresholds(bad)).toThrow(RangeError);
  });
});
