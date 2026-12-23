import type { LessonPlanDto } from '../portal/lesson-plan.dto';
import {
  gradeAnswer,
  questionCount,
  summarizeLesson,
} from '../portal/lesson-progress';
import type { LessonAnswer } from '../portal/lesson-progress';
import type {
  HomeworkAnswerEntity,
  HomeworkLearnerEntity,
} from './homework-lesson.entity';

export function lessonHomeworkProgress(
  plan: LessonPlanDto,
  events: HomeworkAnswerEntity[],
) {
  const latest = new Map<string, LessonAnswer>();
  for (const event of [...events].sort((a, b) => a.sequence - b.sequence))
    latest.set(event.blockId, { blockId: event.blockId, values: event.values });
  const answers = [...latest.values()];
  const summary = summarizeLesson(plan, answers);
  return {
    ...summary,
    answers,
    score: summary.answered
      ? Math.round((summary.correct / summary.total) * 10000) / 100
      : null,
  };
}
/** Bài làm chi tiết: từng khối tự chấm kèm đáp án mới nhất của học viên (null = chưa làm). */
export function lessonHomeworkQuestions(
  plan: LessonPlanDto,
  events: HomeworkAnswerEntity[],
) {
  const latest = new Map<string, HomeworkAnswerEntity>();
  for (const event of [...events].sort((a, b) => a.sequence - b.sequence))
    latest.set(event.blockId, event);
  return plan.blocks
    .filter((block) => questionCount(block))
    .map((block) => {
      const answer = latest.get(block.id);
      return {
        block,
        total: questionCount(block),
        correct: answer ? gradeAnswer(block, answer.values).correct : 0,
        values: answer?.values ?? null,
        answeredAt: answer?.answeredAt ?? null,
      };
    });
}
// Largest remainder: displayed percentages add up to exactly 100.0%, including thirds.
export function percentageGroups(counts: Record<string, number>) {
  const total = Object.values(counts).reduce((sum, n) => sum + n, 0);
  const groups = Object.entries(counts).map(([key, count]) => ({
    key,
    count,
    units: total ? Math.floor((count / total) * 1000) : 0,
    remainder: total ? ((count / total) * 1000) % 1 : 0,
  }));
  if (total) {
    let left = 1000 - groups.reduce((sum, g) => sum + g.units, 0);
    for (const g of [...groups].sort((a, b) => b.remainder - a.remainder)) {
      if (!left--) break;
      g.units++;
    }
  }
  return groups.map(({ key, count, units }) => ({
    key,
    count,
    percent: units / 10,
  }));
}
export function homeworkLearnerState(
  learner: HomeworkLearnerEntity,
  progress: Pick<
    ReturnType<typeof lessonHomeworkProgress>,
    'answered' | 'total'
  >,
  cutoff: Date,
) {
  const viewed = learner.firstViewedAt && learner.firstViewedAt <= cutoff;
  return !viewed
    ? 'unseen'
    : !progress.answered
      ? 'viewed'
      : progress.answered === progress.total
        ? 'completed'
        : 'in_progress';
}
