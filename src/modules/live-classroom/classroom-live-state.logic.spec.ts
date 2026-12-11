import {
  applySettings,
  applyTimer,
  LiveStateError,
  moveToRoom,
  normalizeActivity,
  openBreakout,
  requestHelp,
  rollDice,
  spinWheel,
  validateBroadcast,
  visitRoom,
  type LiveBreakout,
} from './classroom-live-state.logic';

describe('classroom live state logic', () => {
  const now = new Date('2026-12-11T10:00:00.000Z');
  const later = (sec: number) => new Date(now.getTime() + sec * 1000);
  const first = () => 0;

  describe('timer', () => {
    it('starts, pauses with remaining time, resumes and resets', () => {
      const started = applyTimer(
        null,
        { action: 'start', durationSec: 60 },
        'u',
        now,
      );
      expect(started).toMatchObject({
        status: 'running',
        remainingSec: 60,
        endsAt: later(60).toISOString(),
      });
      const paused = applyTimer(started, { action: 'pause' }, 'u', later(20.5));
      expect(paused).toMatchObject({
        status: 'paused',
        remainingSec: 40,
        endsAt: null,
      });
      const resumed = applyTimer(paused, { action: 'resume' }, 'u', later(100));
      expect(resumed.endsAt).toBe(later(140).toISOString());
      expect(
        applyTimer(resumed, { action: 'reset' }, 'u', later(101)),
      ).toMatchObject({
        status: 'paused',
        remainingSec: 60,
      });
    });
    it('reports finished timers and rejects invalid input', () => {
      const started = applyTimer(
        null,
        { action: 'start', durationSec: 5 },
        'u',
        now,
      );
      expect(normalizeActivity(started, later(6))).toMatchObject({
        status: 'finished',
        remainingSec: 0,
      });
      expect(() =>
        applyTimer(null, { action: 'start', durationSec: 4 }, 'u', now),
      ).toThrow(LiveStateError);
      expect(() =>
        applyTimer(null, { action: 'start', durationSec: 3601 }, 'u', now),
      ).toThrow(LiveStateError);
      expect(() => applyTimer(null, { action: 'pause' }, 'u', now)).toThrow(
        'Đồng hồ không chạy',
      );
      expect(() =>
        applyTimer(started, { action: 'pause' }, 'u', later(10)),
      ).toThrow('Đồng hồ không chạy');
      expect(() => applyTimer(null, { action: 'boom' }, 'u', now)).toThrow(
        'Thao tác đồng hồ không hợp lệ',
      );
    });
  });

  it('rolls 1-3 dice within 1..6 using the injected random source', () => {
    expect(rollDice(3, (max) => max - 1, now).values).toEqual([6, 6, 6]);
    expect(rollDice(1, first, now).values).toEqual([1]);
    expect(() => rollDice(4, first, now)).toThrow('Số xúc xắc phải từ 1 đến 3');
    expect(() => rollDice('2', first, now)).toThrow(LiveStateError);
  });

  describe('wheel', () => {
    const candidates = [
      { userId: 'a', displayName: 'An' },
      { userId: 'b', displayName: 'Bình' },
    ];
    it('excludes previous picks only when asked and resets the history', () => {
      const one = spinWheel(
        null,
        candidates,
        { excludePicked: true },
        first,
        now,
      );
      expect(one).toMatchObject({ pickedUserId: 'a', excluded: ['a'] });
      const two = spinWheel(
        one,
        candidates,
        { excludePicked: true },
        first,
        now,
      );
      expect(two).toMatchObject({ pickedUserId: 'b', excluded: ['a', 'b'] });
      expect(() =>
        spinWheel(two, candidates, { excludePicked: true }, first, now),
      ).toThrow('Không còn học sinh để quay');
      expect(
        spinWheel(two, candidates, { excludePicked: false }, first, now)
          .pickedUserId,
      ).toBe('a');
      expect(
        spinWheel(
          two,
          candidates,
          { excludePicked: true, reset: true },
          first,
          now,
        ),
      ).toMatchObject({
        pickedUserId: 'a',
        excluded: ['a'],
      });
    });
    it('rejects an empty class', () => {
      expect(() => spinWheel(null, [], {}, first, now)).toThrow(
        'Không còn học sinh để quay',
      );
    });
  });

  it('validates settings', () => {
    expect(
      applySettings(
        { studentEffectsAllowed: true },
        { studentEffectsAllowed: false },
      ),
    ).toEqual({
      studentEffectsAllowed: false,
    });
    expect(() => applySettings({ studentEffectsAllowed: true }, {})).toThrow(
      LiveStateError,
    );
  });

  describe('breakout', () => {
    const roster = ['s1', 's2', 's3', 's4', 's5'];
    const rooms = [{ name: 'Nhóm 1' }, { name: 'Nhóm 2' }];
    const open = (): LiveBreakout =>
      openBreakout(
        null,
        { rooms, mode: 'auto', durationSec: 600 },
        roster,
        ['s1', 's2', 's3', 'x'],
        first,
        now,
      );

    it('auto-assigns connected class students round-robin', () => {
      const breakout = open();
      expect(breakout.rooms.map((room) => room.userIds.length)).toEqual([2, 1]);
      expect(breakout.rooms.flatMap((room) => room.userIds).sort()).toEqual([
        's1',
        's2',
        's3',
      ]);
      expect(breakout.endsAt).toBe(later(600).toISOString());
      expect(() =>
        openBreakout(breakout, { rooms, mode: 'auto' }, roster, [], first, now),
      ).toThrow('Lớp đang chia nhóm');
    });
    it('validates manual assignments and room bounds', () => {
      const manual = openBreakout(
        null,
        { rooms, mode: 'manual', assignments: { 0: ['s1'], 1: ['s5'] } },
        roster,
        [],
        first,
        now,
      );
      expect(manual.rooms.map((room) => room.userIds)).toEqual([
        ['s1'],
        ['s5'],
      ]);
      expect(() =>
        openBreakout(
          null,
          { rooms, mode: 'manual', assignments: { 0: ['s1'], 1: ['s1'] } },
          roster,
          [],
          first,
          now,
        ),
      ).toThrow('Một học sinh chỉ được ở một nhóm');
      expect(() =>
        openBreakout(
          null,
          { rooms, mode: 'manual', assignments: { 0: ['intruder'] } },
          roster,
          [],
          first,
          now,
        ),
      ).toThrow('Học sinh không thuộc lớp học này');
      expect(() =>
        openBreakout(
          null,
          { rooms: [{ name: 'A' }], mode: 'auto' },
          roster,
          [],
          first,
          now,
        ),
      ).toThrow('Số nhóm phải từ 2 đến 20');
      expect(() =>
        openBreakout(
          null,
          { rooms: [{ name: ' ' }, { name: 'B' }], mode: 'auto' },
          roster,
          [],
          first,
          now,
        ),
      ).toThrow('Tên nhóm phải từ 1 đến 40 ký tự');
      expect(() =>
        openBreakout(
          null,
          { rooms, mode: 'auto', durationSec: 30 },
          roster,
          [],
          first,
          now,
        ),
      ).toThrow(LiveStateError);
    });
    it('moves students, handles help requests and teacher visits', () => {
      let breakout = open();
      const student = breakout.rooms[0].userIds[0];
      breakout = requestHelp(breakout, student, now);
      breakout = requestHelp(breakout, student, now);
      expect(breakout.helpRequests).toEqual([
        { roomId: 'r1', userId: student, at: now.toISOString() },
      ]);
      breakout = visitRoom(breakout, 'r1');
      expect(breakout).toMatchObject({ teacherRoomId: 'r1', helpRequests: [] });
      breakout = moveToRoom(breakout, student, 'r2', roster);
      expect(breakout.rooms[1].userIds).toContain(student);
      expect(breakout.rooms[0].userIds).not.toContain(student);
      breakout = moveToRoom(breakout, student, null, roster);
      expect(breakout.rooms.flatMap((room) => room.userIds)).not.toContain(
        student,
      );
      expect(() => requestHelp(breakout, student, now)).toThrow(
        'Bạn chưa ở trong nhóm nào',
      );
      expect(() => moveToRoom(breakout, 'intruder', 'r1', roster)).toThrow(
        'Học sinh không thuộc lớp học này',
      );
      expect(() => visitRoom(breakout, 'r9')).toThrow('Không tìm thấy nhóm');
      expect(() => visitRoom(null, null)).toThrow('Lớp chưa chia nhóm');
    });
  });

  it('validates broadcast text', () => {
    expect(validateBroadcast('  Còn 2 phút  ')).toBe('Còn 2 phút');
    expect(() => validateBroadcast('')).toThrow(LiveStateError);
    expect(() => validateBroadcast('x'.repeat(301))).toThrow(LiveStateError);
  });
});
