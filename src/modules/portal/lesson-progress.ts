import { BadRequestException } from '@nestjs/common';
import type { LessonPlanBlockDto, LessonPlanDto } from './lesson-plan.dto';

export interface LessonAnswer {
  blockId: string;
  values: number[];
}

// Each quiz/order is one question; each matching/group card is one question.
export function questionCount(block: LessonPlanBlockDto): number {
  if (block.type === 'quiz')
    return Number(
      block.options.length >= 2 &&
        block.options.every((o) => o.trim()) &&
        block.answer >= 0 &&
        block.answer < block.options.length,
    );
  if (block.type === 'ordering')
    return Number(
      block.sequence.length >= 2 && block.sequence.every((s) => s.trim()),
    );
  if (block.type === 'matching' || block.type === 'group-sort') {
    const valid =
      block.pairs.length >= 2 &&
      block.pairs.every((p) => p.left.trim() && p.right.trim());
    return valid &&
      (block.type !== 'group-sort' ||
        new Set(block.pairs.map((p) => p.right.trim())).size >= 2)
      ? block.pairs.length
      : 0;
  }
  return 0;
}

export function gradeAnswer(block: LessonPlanBlockDto, values: number[]) {
  const total = questionCount(block);
  const size =
    block.type === 'quiz'
      ? block.options.length
      : block.type === 'ordering'
        ? block.sequence.length
        : block.type === 'matching'
          ? block.pairs.length
          : new Set(block.pairs.map((p) => p.right.trim())).size;
  const expected =
    block.type === 'quiz' ? 1 : block.type === 'ordering' ? size : total;
  if (
    !total ||
    values.length !== expected ||
    values.some((v) => !Number.isInteger(v) || v < 0 || v >= size) ||
    (['matching', 'ordering'].includes(block.type) &&
      new Set(values).size !== size)
  )
    throw new BadRequestException('Câu trả lời không hợp lệ');
  const groups = [...new Set(block.pairs.map((p) => p.right.trim()))];
  const correct =
    block.type === 'quiz'
      ? Number(values[0] === block.answer)
      : block.type === 'ordering'
        ? Number(values.every((v, i) => v === i))
        : values.filter((v, i) =>
            block.type === 'matching'
              ? v === i
              : groups[v] === block.pairs[i].right.trim(),
          ).length;
  return { answered: total, correct };
}

export function summarizeLesson(
  plan: LessonPlanDto,
  answers: LessonAnswer[] = [],
) {
  let answered = 0,
    correct = 0;
  for (const block of plan.blocks) {
    const answer = answers.find((a) => a.blockId === block.id);
    if (answer && questionCount(block)) {
      const result = gradeAnswer(block, answer.values);
      answered += result.answered;
      correct += result.correct;
    }
  }
  return {
    total: plan.blocks.reduce((sum, b) => sum + questionCount(b), 0),
    answered,
    correct,
    incorrect: answered - correct,
  };
}
