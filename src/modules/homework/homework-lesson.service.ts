import { ScheduleStatus } from '../schedule/schedule.enum';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { DataSource, EntityManager, In, LessThanOrEqual } from 'typeorm';
import { BaseService } from 'src/common/sql/base.service';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { PortalService } from '../portal/portal.service';
import { PortalRecordEntity } from '../portal/portal-record.entity';
import { EnrollmentEntity } from '../enrollment/enrollment.entity';
import { StudentEntity } from '../student/student.entity';
import { ScheduleEntity } from '../schedule/schedule.entity';
import { HomeworkEntity } from './homework.entity';
import { HomeworkStatus } from './homework.enum';
import {
  HomeworkAnswerEntity,
  HomeworkLearnerEntity,
  HomeworkLessonEntity,
} from './homework-lesson.entity';
import {
  AssignHomeworkLessonDto,
  HomeworkLessonAnswerDto,
} from './homework-lesson.dto';
import { gradeAnswer } from '../portal/lesson-progress';
import {
  homeworkLearnerState,
  lessonHomeworkProgress,
  lessonHomeworkQuestions,
  percentageGroups,
} from './homework-lesson-report';

@Injectable()
export class HomeworkLessonService extends BaseService {
  constructor(
    private readonly db: DataSource,
    private readonly portal: PortalService,
  ) {
    super();
  }
  async assign(user: JwtPayload, dto: AssignHomeworkLessonDto) {
    await this.portal.scope(user, dto.classId, true);
    if (
      !Number.isFinite(Date.parse(dto.deadline)) ||
      Date.parse(dto.deadline) <= Date.now()
    )
      throw new BadRequestException('Hạn nộp phải ở tương lai');
    return this.db.transaction(async (manager) => {
      const source = await manager.getRepository(PortalRecordEntity).findOne({
        where: {
          id: dto.lessonPlanId,
          kind: 'teacher-plan',
          ownerId: user.userId,
        },
        lock: { mode: 'pessimistic_read' },
      });
      const plan = source?.content.plan;
      if (!source || !plan || !plan.title.trim())
        throw new NotFoundException('Không tìm thấy giáo án của bạn');
      if (source.classId) await this.portal.scope(user, source.classId, true);
      if (!lessonHomeworkProgress(plan, []).total)
        throw new BadRequestException('Chọn giáo án có câu hỏi hỗ trợ tự chấm');
      const schedule = dto.scheduleId
        ? await manager
            .getRepository(ScheduleEntity)
            .findOneBy({ id: dto.scheduleId, classId: dto.classId })
        : null;
      if (
        dto.scheduleId &&
        (!schedule || schedule.status === ScheduleStatus.CANCELLED)
      )
        throw new BadRequestException('Buổi học không thuộc lớp hoặc đã hủy');
      if (schedule && Date.parse(dto.deadline) > +new Date(schedule.startAt))
        throw new BadRequestException(
          'Hạn chuẩn bị bài phải trước hoặc bằng giờ bắt đầu buổi học',
        );
      const ctx = await this.portal.context(user);
      const scopeBranchId = ctx.user.staff!.branchId;
      if (source.scopeBranchId && source.scopeBranchId !== scopeBranchId)
        throw new ForbiddenException('Giáo án không thuộc cơ sở');
      const homework = await manager.getRepository(HomeworkEntity).save({
        classId: dto.classId,
        scheduleId: dto.scheduleId || null,
        title: plan.title,
        deadline: new Date(dto.deadline),
        status: HomeworkStatus.ASSIGNED,
        scopeBranchId,
        createdBy: user.userId,
      });
      await manager.getRepository(HomeworkLessonEntity).save({
        homeworkId: homework.id,
        lessonPlanId: source.id,
        snapshot: structuredClone(plan),
        backgroundFileId: plan.appearance?.backgroundFileId || null,
        cutoffAt: new Date(schedule?.startAt || dto.deadline),
        scopeBranchId,
        createdBy: user.userId,
      });
      const roster = await manager
        .getRepository(EnrollmentEntity)
        .findBy({ classId: dto.classId, isCurrent: true });
      const studentIds = [...new Set(roster.map((r) => r.studentId))];
      if (studentIds.length)
        await manager.getRepository(HomeworkLearnerEntity).save(
          studentIds.map((studentId) => ({
            homeworkId: homework.id,
            studentId,
            firstViewedAt: null,
            lastViewedAt: null,
            answerVersion: 0,
            scopeBranchId,
            createdBy: user.userId,
          })),
        );
      return { id: homework.id };
    });
  }
  private async access(
    user: JwtPayload,
    id: string,
    manager = this.db.manager,
    teacher = false,
  ) {
    const homework = await manager
      .getRepository(HomeworkEntity)
      .findOneBy({ id });
    if (!homework) throw new NotFoundException('Không tìm thấy bài tập');
    const ctx = await this.portal.scope(user, homework.classId, teacher);
    const lesson = await manager
      .getRepository(HomeworkLessonEntity)
      .findOneBy({ homeworkId: id });
    if (!lesson) throw new NotFoundException('Bài tập không có giáo án');
    return { homework, lesson, ctx };
  }
  private async learner(
    user: JwtPayload,
    id: string,
    manager: EntityManager,
    lock = false,
  ) {
    const access = await this.access(user, id, manager);
    if (!access.ctx.student)
      throw new ForbiddenException('Chỉ học viên được làm bài tập');
    const row = await manager.getRepository(HomeworkLearnerEntity).findOne({
      where: { homeworkId: id, studentId: access.ctx.user.studentId! },
      ...(lock ? { lock: { mode: 'pessimistic_write' as const } } : {}),
    });
    if (!row)
      throw new ForbiddenException('Bạn không thuộc danh sách được giao bài');
    return { ...access, row };
  }
  private async result(
    manager: EntityManager,
    lesson: HomeworkLessonEntity,
    row: HomeworkLearnerEntity,
  ) {
    const events = await manager
      .getRepository(HomeworkAnswerEntity)
      .findBy({ learnerId: row.id });
    return {
      ...lessonHomeworkProgress(lesson.snapshot, events),
      firstViewedAt: row.firstViewedAt,
    };
  }
  async get(user: JwtPayload, id: string) {
    const { lesson, row } = await this.learner(user, id, this.db.manager);
    return {
      ...lesson.snapshot,
      id,
      progress: await this.result(this.db.manager, lesson, row),
    };
  }
  async open(user: JwtPayload, id: string) {
    return this.db.transaction(async (manager) => {
      const { lesson, row } = await this.learner(user, id, manager, true);
      row.firstViewedAt ||= new Date();
      row.lastViewedAt = new Date();
      row.updatedBy = user.userId;
      await manager.getRepository(HomeworkLearnerEntity).save(row);
      return this.result(manager, lesson, row);
    });
  }
  async answer(user: JwtPayload, id: string, dto: HomeworkLessonAnswerDto) {
    return this.db.transaction(async (manager) => {
      const { homework, lesson, row } = await this.learner(
        user,
        id,
        manager,
        true,
      );
      if (homework.status !== HomeworkStatus.ASSIGNED)
        throw new ForbiddenException('Bài tập không nhận bài làm');
      if (!row.firstViewedAt)
        throw new BadRequestException('Mở bài tập trước khi gửi đáp án');
      if (lesson.snapshot.revision !== dto.revision)
        throw new ConflictException('Phiên bản bài tập không hợp lệ');
      const block = lesson.snapshot.blocks.find((b) => b.id === dto.blockId);
      if (!block) throw new BadRequestException('Câu hỏi không thuộc bài tập');
      gradeAnswer(block, dto.values);
      const answers = manager.getRepository(HomeworkAnswerEntity);
      const existing = await answers.findOneBy({
        learnerId: row.id,
        requestId: dto.requestId,
      });
      if (existing) {
        if (
          existing.blockId !== dto.blockId ||
          JSON.stringify(existing.values) !== JSON.stringify(dto.values)
        )
          throw new ConflictException('Mã yêu cầu đã dùng cho đáp án khác');
      } else {
        row.answerVersion++;
        row.updatedBy = user.userId;
        await manager.getRepository(HomeworkLearnerEntity).save(row);
        await answers.save({
          learnerId: row.id,
          requestId: dto.requestId,
          blockId: dto.blockId,
          values: dto.values,
          sequence: row.answerVersion,
          answeredAt: new Date(),
          scopeBranchId: row.scopeBranchId,
          createdBy: user.userId,
        });
      }
      return this.result(manager, lesson, row);
    });
  }
  /** Giáo viên xem bài làm hiện tại của một học viên, kể cả phần làm sau mốc thống kê. */
  async studentWork(user: JwtPayload, id: string, studentId: string) {
    const { homework, lesson } = await this.access(
      user,
      id,
      this.db.manager,
      true,
    );
    const row = await this.db
      .getRepository(HomeworkLearnerEntity)
      .findOneBy({ homeworkId: id, studentId });
    if (!row)
      throw new NotFoundException(
        'Học viên không thuộc danh sách được giao bài',
      );
    const student = await this.db
      .getRepository(StudentEntity)
      .findOneBy({ id: studentId });
    const events = await this.db
      .getRepository(HomeworkAnswerEntity)
      .findBy({ learnerId: row.id });
    const { total, answered, correct, incorrect, score } =
      lessonHomeworkProgress(lesson.snapshot, events);
    return {
      id,
      title: homework.title,
      studentId,
      name: student?.name || 'Học viên không còn trong danh sách',
      code: student?.code || '',
      firstViewedAt: row.firstViewedAt,
      total,
      answered,
      correct,
      incorrect,
      score,
      questions: lessonHomeworkQuestions(lesson.snapshot, events),
    };
  }
  async report(user: JwtPayload, id: string) {
    const { homework, lesson } = await this.access(
      user,
      id,
      this.db.manager,
      true,
    );
    const cutoff = new Date(Math.min(Date.now(), +new Date(lesson.cutoffAt)));
    const learners = await this.db
      .getRepository(HomeworkLearnerEntity)
      .findBy({ homeworkId: id });
    const students = learners.length
      ? await this.db
          .getRepository(StudentEntity)
          .findBy({ id: In(learners.map((r) => r.studentId)) })
      : [];
    const events = learners.length
      ? await this.db.getRepository(HomeworkAnswerEntity).findBy({
          learnerId: In(learners.map((r) => r.id)),
          answeredAt: LessThanOrEqual(cutoff),
        })
      : [];
    const items = learners.map((row) => {
      const attempts = events.filter((e) => e.learnerId === row.id);
      const full = lessonHomeworkProgress(lesson.snapshot, attempts);
      const progress = {
        total: full.total,
        answered: full.answered,
        correct: full.correct,
        incorrect: full.incorrect,
        score: full.score,
      };
      const student = students.find((s) => s.id === row.studentId);
      return {
        studentId: row.studentId,
        name: student?.name || 'Học viên không còn trong danh sách',
        code: student?.code || '',
        ...progress,
        state: homeworkLearnerState(row, progress, cutoff),
        firstViewedAt:
          row.firstViewedAt && row.firstViewedAt <= cutoff
            ? row.firstViewedAt
            : null,
        lastAnsweredAt:
          attempts.sort((a, b) => b.sequence - a.sequence)[0]?.answeredAt ||
          null,
      };
    });
    const counts = { unseen: 0, viewed: 0, in_progress: 0, completed: 0 };
    for (const item of items) counts[item.state]++;
    const total =
      lessonHomeworkProgress(lesson.snapshot, []).total * items.length;
    const correct = items.reduce((sum, s) => sum + s.correct, 0),
      incorrect = items.reduce((sum, s) => sum + s.incorrect, 0);
    const scored = items.filter((s) => s.score !== null);
    return {
      id,
      title: homework.title,
      classId: homework.classId,
      cutoffAt: lesson.cutoffAt,
      asOf: cutoff,
      totalStudents: items.length,
      totalQuestions: total,
      readiness: percentageGroups(counts),
      results: percentageGroups({
        correct,
        incorrect,
        unanswered: total - correct - incorrect,
      }),
      scoredStudents: scored.length,
      averageScore: scored.length
        ? Math.round(
            (scored.reduce((sum, s) => sum + s.score!, 0) / scored.length) *
              100,
          ) / 100
        : null,
      items,
    };
  }
}
