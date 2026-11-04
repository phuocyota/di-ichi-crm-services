import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { BaseService } from 'src/common/sql/base.service';
import { DataSource, In } from 'typeorm';
import { ElearningVisitDto } from './lesson-plan.dto';
import { PortalRecordEntity } from './portal-record.entity';
import { PortalService } from './portal.service';

@Injectable()
export class ElearningService extends BaseService {
  constructor(
    private readonly db: DataSource,
    private readonly portal: PortalService,
  ) {
    super();
  }
  async publish(u: JwtPayload, id: string, revision: number) {
    const ctx = await this.portal.context(u);
    if (ctx.student) throw new ForbiddenException();
    return this.db.transaction(async (manager) => {
      const repo = manager.getRepository(PortalRecordEntity);
      const source = await repo.findOne({
        where: { id, kind: 'teacher-plan', ownerId: u.userId },
        lock: { mode: 'pessimistic_write' },
      });
      if (!source || !source.classId || !ctx.classIds.includes(source.classId))
        throw new ForbiddenException(
          'Chọn lớp được phân công và lưu bài trước khi giao',
        );
      const plan = source.content.plan!;
      if (plan.revision !== revision)
        throw new ConflictException(
          'Bài đã thay đổi. Mở lại bản mới nhất trước khi giao',
        );
      if (
        plan.editorMode !== 'elearning' ||
        !plan.title.trim() ||
        !plan.pages?.length ||
        plan.pages.some(
          (p) => !p.title.trim() || !plan.blocks.some((b) => b.pageId === p.id),
        )
      )
        throw new BadRequestException(
          'Hoàn thiện tên bài và nội dung từng trang trước khi giao',
        );
      for (const b of plan.blocks) {
        const complete = ['heading', 'text'].includes(b.type)
          ? Boolean(b.title.trim() || b.body.trim())
          : ['image', 'video'].includes(b.type)
            ? Boolean(b.url)
            : b.type === 'quiz'
              ? Boolean(
                  b.title.trim() &&
                  b.options.length >= 2 &&
                  b.options.every((o) => o.trim()) &&
                  b.answer < b.options.length,
                )
              : ['matching', 'memory', 'open-box', 'group-sort'].includes(
                    b.type,
                  )
                ? b.pairs.length >= 2 &&
                  b.pairs.every((p) => p.left.trim() && p.right.trim()) &&
                  (b.type !== 'group-sort' ||
                    new Set(b.pairs.map((p) => p.right.trim())).size >= 2)
                : b.sequence.length >= 2 && b.sequence.every((s) => s.trim());
        if (!complete)
          throw new BadRequestException(
            'Hoàn thiện nội dung các đối tượng trước khi giao',
          );
      }
      const old = await repo.findOne({
        where: { kind: 'elearning-course', parentId: id, ownerId: u.userId },
        lock: { mode: 'pessimistic_write' },
      });
      const saved = await repo.save(
        repo.create({
          ...(old ? { id: old.id } : {}),
          scopeBranchId: source.scopeBranchId,
          classId: source.classId,
          kind: 'elearning-course',
          parentId: id,
          ownerId: u.userId,
          createdBy: old?.createdBy || u.userId,
          updatedBy: u.userId,
          content: {
            title: plan.title,
            published: true,
            plan,
            courseVersion: (old?.content.courseVersion || 0) + 1,
          },
        }),
      );
      return { id: saved.id, version: saved.content.courseVersion };
    });
  }
  async withdraw(u: JwtPayload, id: string) {
    const ctx = await this.portal.context(u);
    if (ctx.student) throw new ForbiddenException();
    return this.db.transaction(async (manager) => {
      const repo = manager.getRepository(PortalRecordEntity);
      const course = await repo.findOne({
        where: {
          id,
          kind: 'elearning-course',
          ownerId: u.userId,
        },
        lock: { mode: 'pessimistic_write' },
      });
      if (!course?.classId || !ctx.classIds.includes(course.classId))
        throw new NotFoundException();
      course.content = { ...course.content, published: false };
      await repo.save(course);
      return { withdrawn: true };
    });
  }
  async list(u: JwtPayload) {
    const ctx = await this.portal.context(u);
    if (!ctx.classIds.length) return { items: [] };
    const records = await this.db.getRepository(PortalRecordEntity).find({
      where: {
        kind: 'elearning-course',
        classId: In(ctx.classIds),
        ...(!ctx.student ? { ownerId: u.userId } : {}),
      },
      order: { updatedAt: 'DESC' },
    });
    const progress = ctx.student
      ? await this.db.getRepository(PortalRecordEntity).findBy({
          kind: 'elearning-progress',
          ownerId: u.userId,
          classId: In(ctx.classIds),
        })
      : [];
    return {
      items: records
        .filter((r) => !ctx.student || r.content.published)
        .map((r) => ({
          id: r.id,
          sourceId: r.parentId,
          title: r.content.title,
          classId: r.classId,
          className: ctx.classes.find((c) => c.id === r.classId)?.name,
          published: r.content.published,
          version: r.content.courseVersion,
          pageCount: r.content.plan?.pages?.length || 0,
          visitedPageIds:
            progress.find(
              (p) =>
                p.parentId === r.id &&
                p.content.courseVersion === r.content.courseVersion,
            )?.content.pageIds || [],
        })),
    };
  }
  async get(u: JwtPayload, id: string) {
    const ctx = await this.portal.context(u);
    const course = await this.db
      .getRepository(PortalRecordEntity)
      .findOneBy({ id, kind: 'elearning-course' });
    if (
      !course?.classId ||
      !ctx.classIds.includes(course.classId) ||
      (ctx.student ? !course.content.published : course.ownerId !== u.userId)
    )
      throw new NotFoundException(
        'Bài học không còn được giao cho lớp của bạn',
      );
    return course;
  }
  async read(u: JwtPayload, id: string) {
    const course = await this.get(u, id);
    const progress = await this.db.getRepository(PortalRecordEntity).findOneBy({
      kind: 'elearning-progress',
      parentId: id,
      ownerId: u.userId,
    });
    return {
      id: course.id,
      ...course.content.plan,
      version: course.content.courseVersion,
      visitedPageIds:
        progress?.content.courseVersion === course.content.courseVersion
          ? progress?.content.pageIds || []
          : [],
    };
  }
  async visit(u: JwtPayload, id: string, dto: ElearningVisitDto) {
    const ctx = await this.portal.context(u);
    if (!ctx.student) throw new ForbiddenException();
    await this.get(u, id);
    return this.db.transaction(async (manager) => {
      const repo = manager.getRepository(PortalRecordEntity);
      // Serialize visits and publication on the course, so two tabs cannot lose progress.
      const course = await repo.findOne({
        where: { id, kind: 'elearning-course' },
        lock: { mode: 'pessimistic_write' },
      });
      if (
        !course?.content.published ||
        !course.classId ||
        !ctx.classIds.includes(course.classId)
      )
        throw new NotFoundException();
      if (dto.version !== course.content.courseVersion)
        throw new ConflictException(
          'Giáo viên đã giao bản mới. Tải lại bài học',
        );
      if (!course.content.plan?.pages?.some((p) => p.id === dto.pageId))
        throw new BadRequestException('Trang không thuộc bài học');
      const old = await repo.findOneBy({
        kind: 'elearning-progress',
        parentId: id,
        ownerId: u.userId,
      });
      const pageIds = [
        ...new Set([
          ...(old?.content.courseVersion === dto.version
            ? old.content.pageIds || []
            : []),
          dto.pageId,
        ]),
      ];
      await repo.save(
        repo.create({
          ...(old ? { id: old.id } : {}),
          scopeBranchId: course.scopeBranchId,
          classId: course.classId,
          kind: 'elearning-progress',
          parentId: id,
          ownerId: u.userId,
          createdBy: u.userId,
          updatedBy: u.userId,
          content: { courseVersion: dto.version, pageIds },
        }),
      );
      return { visitedPageIds: pageIds };
    });
  }
}
