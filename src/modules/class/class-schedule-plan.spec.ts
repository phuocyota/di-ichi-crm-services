import { buildClassSchedulePlan } from './class-schedule-plan';
const slots = [
  { weekday: 1, startTime: '14:00', endTime: '16:00' },
  { weekday: 3, startTime: '14:00', endTime: '16:00' },
];
it('generates every planned lesson through the inclusive class end date in Vietnam time', () => {
  const plan = buildClassSchedulePlan(slots, '2026-11-02', '2026-11-11', true);
  expect(plan.sessions.map((s) => s.startAt)).toEqual([
    '2026-11-02T07:00:00.000Z',
    '2026-11-04T07:00:00.000Z',
    '2026-11-09T07:00:00.000Z',
    '2026-11-11T07:00:00.000Z',
  ]);
  expect(plan.sessions[0].endAt).toBe('2026-11-02T09:00:00.000Z');
});
it('keeps the weekly plan without dated sessions when full-course repetition is off', () => {
  expect(
    buildClassSchedulePlan(slots, '2026-11-02', '2027-03-02', false).sessions,
  ).toEqual([]);
});
it('rejects invalid dates, missing slots and a date range without matching days', () => {
  expect(() =>
    buildClassSchedulePlan(slots, '2026-02-30', '2026-03-10', true),
  ).toThrow();
  expect(() =>
    buildClassSchedulePlan(slots, '2026-11-11', '2026-11-02', true),
  ).toThrow();
  expect(() =>
    buildClassSchedulePlan([], '2026-11-02', '2026-11-11', true),
  ).toThrow();
  expect(() =>
    buildClassSchedulePlan(slots, '2026-11-03', '2026-11-03', true),
  ).toThrow();
});
