import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { BaseService } from 'src/common/sql/base.service';
import { DataSource, In, IsNull } from 'typeorm';
import { EnrollmentEntity } from '../enrollment/enrollment.entity';
import { StudentEntity } from '../student/student.entity';
import { UserAccountEntity } from '../user-account/user-account.entity';
import { LessonAnswerDto } from './lesson-plan.dto';
import { gradeAnswer, summarizeLesson } from './lesson-progress';
import { LESSON_PROGRESS_CHANNEL } from './lesson-progress.events';
import { PortalRecordEntity } from './portal-record.entity';
import { PortalService } from './portal.service';

@Injectable()
export class LessonProgressService extends BaseService {
  constructor(
    private readonly db: DataSource,
    private readonly portal: PortalService,
  ) {
    super();
  }

  async answer(u: JwtPayload, id: string, dto: LessonAnswerDto) {
    const ctx = await this.portal.context(u);
    if (!ctx.student) throw new ForbiddenException();
    return this.db.transaction(async (manager) => {
      const repo = manager.getRepository(PortalRecordEntity);
      // Serialize submissions against the same plan, including edits and withdrawals.
      const source = await repo.findOne({
        where: { id, kind: 'teacher-plan' },
        lock: { mode: 'pessimistic_write' },
      });
      if (
        !source?.classId ||
        !ctx.classIds.includes(source.classId) ||
        source.content.status !== 'ready' ||
        source.content.plan?.editorMode === 'elearning'
      )
        throw new NotFoundException(
          'Giáo án không còn được chia sẻ cho lớp của bạn',
        );
      const plan = source.content.plan!;
      if (plan.revision !== dto.revision)
        throw new ConflictException(
          'Giáo án đã thay đổi. Tải lại bài học trước khi làm tiếp.',
        );
      const block = plan.blocks.find((b) => b.id === dto.blockId);
      if (!block) throw new BadRequestException('Câu hỏi không thuộc giáo án');
      gradeAnswer(block, dto.values);
      const old = await repo.findOneBy({
        kind: 'lesson-progress',
        parentId: id,
        ownerId: u.userId,
      });
      const answers = [
        ...(old?.content.lessonRevision === dto.revision
          ? old.content.lessonAnswers || []
          : []
        ).filter((a) => a.blockId !== dto.blockId),
        { blockId: dto.blockId, values: dto.values },
      ];
      await repo.save(
        repo.create({
          ...(old ? { id: old.id } : {}),
          scopeBranchId: source.scopeBranchId,
          classId: source.classId,
          kind: 'lesson-progress',
          parentId: id,
          ownerId: u.userId,
          createdBy: old?.createdBy || u.userId,
          updatedBy: u.userId,
          content: { lessonRevision: dto.revision, lessonAnswers: answers },
        }),
      );
      await manager.query('SELECT pg_notify($1, $2)', [
        LESSON_PROGRESS_CHANNEL,
        JSON.stringify({ planId: id, ownerId: source.ownerId }),
      ]);
      return summarizeLesson(plan, answers);
    });
  }

  async report(u: JwtPayload, id: string) {
    const ctx = await this.portal.context(u);
    if (ctx.student) throw new ForbiddenException();
    const source = await this.db
      .getRepository(PortalRecordEntity)
      .findOneBy({ id, kind: 'teacher-plan', ownerId: u.userId });
    if (
      !source?.classId ||
      !ctx.classIds.includes(source.classId) ||
      source.content.plan?.editorMode === 'elearning'
    )
      throw new NotFoundException();
    const enrollments = await this.db
      .getRepository(EnrollmentEntity)
      .findBy({ classId: source.classId, isCurrent: true });
    const ids = [...new Set(enrollments.map((e) => e.studentId))];
    const [students, accounts, progress] = ids.length
      ? await Promise.all([
          this.db.getRepository(StudentEntity).find({
            where: { id: In(ids), deletedAt: IsNull() },
            select: { id: true, name: true, code: true },
          }),
          this.db.getRepository(UserAccountEntity).find({
            where: { studentId: In(ids) },
            select: { id: true, studentId: true },
          }),
          this.db.getRepository(PortalRecordEntity).findBy({
            kind: 'lesson-progress',
            parentId: id,
            classId: source.classId,
          }),
        ])
      : [[], [], []];
    const plan = source.content.plan!;
    const accountMap = new Map(accounts.map((a) => [a.studentId, a.id]));
    const progressMap = new Map(progress.map((p) => [p.ownerId, p]));
    return {
      title: source.content.title,
      revision: plan.revision,
      items: students.map((student) => {
        const result = progressMap.get(accountMap.get(student.id) || '');
        const current = result?.content.lessonRevision === plan.revision;
        return {
          studentId: student.id,
          name: student.name,
          code: student.code,
          ...summarizeLesson(
            plan,
            current ? result?.content.lessonAnswers : [],
          ),
          lastSubmittedAt: current ? result?.updatedAt : null,
        };
      }),
    };
  }
}
