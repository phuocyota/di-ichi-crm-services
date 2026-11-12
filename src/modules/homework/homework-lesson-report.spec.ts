import { percentageGroups } from './homework-lesson-report';
it('uses disjoint chart percentages adding up to 100.0 even for thirds, with no fake empty chart', () => {
  expect(
    percentageGroups({ unseen: 1, viewed: 1, in_progress: 1, completed: 0 }),
  ).toEqual([
    { key: 'unseen', count: 1, percent: 33.4 },
    { key: 'viewed', count: 1, percent: 33.3 },
    { key: 'in_progress', count: 1, percent: 33.3 },
    { key: 'completed', count: 0, percent: 0 },
  ]);
  expect(
    percentageGroups({ unseen: 0, viewed: 0 }).every((g) => g.percent === 0),
  ).toBe(true);
});
