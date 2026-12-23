import type { LessonPlanDto } from '../portal/lesson-plan.dto';
import type { HomeworkAnswerEntity } from './homework-lesson.entity';
import {
  lessonHomeworkQuestions,
  percentageGroups,
} from './homework-lesson-report';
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
it('lists each gradable question with only the latest answer, keeping unanswered ones', () => {
  const quiz = (id: string, answer: number) => ({
    id,
    type: 'quiz',
    options: ['A', 'B'],
    answer,
    pairs: [],
    sequence: [],
  });
  const plan = {
    blocks: [
      quiz('q1', 1),
      { ...quiz('text', 0), type: 'text' },
      quiz('q2', 0),
    ],
  } as unknown as LessonPlanDto;
  const events = [
    { blockId: 'q1', values: [1], sequence: 2, answeredAt: new Date(2) },
    { blockId: 'q1', values: [0], sequence: 1, answeredAt: new Date(1) },
  ] as HomeworkAnswerEntity[];
  expect(
    lessonHomeworkQuestions(plan, events).map(({ block, ...rest }) => ({
      id: block.id,
      ...rest,
    })),
  ).toEqual([
    { id: 'q1', total: 1, correct: 1, values: [1], answeredAt: new Date(2) },
    { id: 'q2', total: 1, correct: 0, values: null, answeredAt: null },
  ]);
});
