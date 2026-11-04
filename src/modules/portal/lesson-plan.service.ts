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
import { FileObjectEntity } from '../file-object/file-object.entity';
import { LessonPlanDto } from './lesson-plan.dto';
import { summarizeLesson } from './lesson-progress';
import { LESSON_PROGRESS_CHANNEL } from './lesson-progress.events';
import { PortalRecordEntity } from './portal-record.entity';
import { PortalService } from './portal.service';

const defaultAppearance = () => ({
  background: 'paper',
  backgroundImage: '',
  backgroundFileId: null,
  opacity: 100,
  animation: 'none',
  decorations: false,
  mascot: 'none',
  mascotSide: 'right',
  mascotMotion: 'float',
});

@Injectable()
export class LessonPlanService extends BaseService {
  constructor(
    private readonly db: DataSource,
    private readonly portal: PortalService,
  ) {
    super();
  }
  private async context(u: JwtPayload) {
    const ctx = await this.portal.context(u);
    if (ctx.student)
      throw new ForbiddenException(
        'Chỉ giáo viên được sử dụng công cụ soạn giáo án',
      );
    return ctx;
  }
  private sharedPlans(classIds: string[]) {
    return this.db
      .getRepository(PortalRecordEntity)
      .createQueryBuilder('r')
      .where('r.kind = :kind', { kind: 'teacher-plan' })
      .andWhere('r.classId IN (:...classIds)', { classIds })
      .andWhere("r.content->>'status' = :status", { status: 'ready' })
      .andWhere(
        "COALESCE(r.content->'plan'->>'editorMode', 'lesson') <> :mode",
        {
          mode: 'elearning',
        },
      );
  }
  async classList(u: JwtPayload) {
    const ctx = await this.portal.context(u);
    if (!ctx.student) throw new ForbiddenException();
    if (!ctx.classIds.length) return { items: [] };
    const records = await this.sharedPlans(ctx.classIds)
      .orderBy('r.updatedAt', 'DESC')
      .addOrderBy('r.id', 'DESC')
      .getMany();
    return {
      items: records.map((r) => ({
        id: r.id,
        classId: r.classId,
        className: ctx.classes.find((c) => c.id === r.classId)?.name,
        title: r.content.title,
        subject: r.content.plan?.subject || '',
        duration: r.content.plan?.duration || 0,
        updatedAt: r.updatedAt,
      })),
    };
  }
  async classGet(u: JwtPayload, id: string) {
    const ctx = await this.portal.context(u);
    if (!ctx.student) throw new ForbiddenException();
    const record = ctx.classIds.length
      ? await this.sharedPlans(ctx.classIds)
          .andWhere('r.id = :id', { id })
          .getOne()
      : null;
    if (!record)
      throw new NotFoundException(
        'Giáo án không còn được chia sẻ cho lớp của bạn',
      );
    const progress = await this.db
      .getRepository(PortalRecordEntity)
      .findOneBy({ kind: 'lesson-progress', parentId: id, ownerId: u.userId });
    return {
      ...record.content.plan,
      id: record.id,
      classId: record.classId,
      updatedAt: record.updatedAt,
      progress: summarizeLesson(
        record.content.plan!,
        progress?.content.lessonRevision === record.content.plan?.revision
          ? progress?.content.lessonAnswers
          : [],
      ),
    };
  }
  async list(u: JwtPayload) {
    const ctx = await this.context(u);
    const records = await this.db.getRepository(PortalRecordEntity).find({
      where: [
        { kind: 'teacher-plan', ownerId: u.userId, classId: IsNull() },
        { kind: 'teacher-plan', ownerId: u.userId, classId: In(ctx.classIds) },
      ],
      order: { updatedAt: 'DESC', id: 'DESC' },
      select: { id: true, classId: true, content: true, updatedAt: true },
    });
    return {
      classes: ctx.classes.map((c) => ({ id: c.id, name: c.name })),
      items: records.map((r) => ({
        id: r.id,
        classId: r.classId,
        title: r.content.title,
        status: r.content.status,
        subject: r.content.plan?.subject || '',
        grade: r.content.plan?.grade || '',
        duration: r.content.plan?.duration ?? 0,
        blockCount: r.content.plan?.blocks?.length ?? 0,
        editorMode: r.content.plan?.editorMode || 'lesson',
        pageCount: r.content.plan?.pages?.length || 1,
        updatedAt: r.updatedAt,
      })),
    };
  }
  async get(u: JwtPayload, id: string) {
    const ctx = await this.context(u);
    const record = await this.db
      .getRepository(PortalRecordEntity)
      .findOneBy({ id, kind: 'teacher-plan', ownerId: u.userId });
    if (
      !record ||
      (record.classId !== null && !ctx.classIds.includes(record.classId))
    )
      throw new NotFoundException('Không tìm thấy giáo án của bạn');
    return {
      id: record.id,
      ...record.content.plan!,
      appearance: {
        ...defaultAppearance(),
        ...record.content.plan?.appearance,
      },
      classId: record.classId,
      revision: record.content.plan?.revision || 0,
      updatedAt: record.updatedAt,
    };
  }
  async save(u: JwtPayload, dto: LessonPlanDto, id?: string) {
    const ctx = await this.context(u);
    const classId = dto.classId || null;
    if (dto.status === 'ready' && !classId)
      throw new BadRequestException(
        'Chọn lớp trước khi đánh dấu giáo án sẵn sàng',
      );
    if (classId && !ctx.classIds.includes(classId))
      throw new ForbiddenException('Bạn không được phân công lớp này');
    if (dto.status === 'ready' && !dto.title.trim())
      throw new BadRequestException('Nhập tên giáo án');
    if (dto.appearance) {
      const { backgroundImage, backgroundFileId } = dto.appearance;
      if (backgroundImage) {
        let url: URL;
        try {
          url = new URL(backgroundImage);
        } catch {
          throw new BadRequestException('Liên kết ảnh nền không hợp lệ');
        }
        if (
          !['http:', 'https:'].includes(url.protocol) ||
          url.username ||
          url.password
        )
          throw new BadRequestException(
            'Ảnh nền phải dùng HTTP/HTTPS và không chứa thông tin đăng nhập',
          );
      }
      if (backgroundImage && backgroundFileId)
        throw new BadRequestException('Chọn ảnh tải lên hoặc liên kết ảnh nền');
      if (backgroundFileId) {
        await this.portal.ownFiles(u, [backgroundFileId]);
        const meta = await this.db
          .getRepository(FileObjectEntity)
          .findOneBy({ id: backgroundFileId });
        if (
          !meta ||
          !['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(
            meta.mimeType,
          ) ||
          Number(meta.sizeBytes) > 10 * 1024 * 1024
        )
          throw new BadRequestException(
            'Ảnh nền cần là PNG, JPEG, WebP hoặc GIF, tối đa 10 MB',
          );
        const file = await this.portal.file(u, backgroundFileId);
        const b = file.buffer;
        const valid =
          b &&
          (meta.mimeType === 'image/png'
            ? b.subarray(0, 8).toString('hex') === '89504e470d0a1a0a'
            : meta.mimeType === 'image/jpeg'
              ? b.subarray(0, 3).toString('hex') === 'ffd8ff'
              : meta.mimeType === 'image/webp'
                ? b.subarray(0, 4).toString() === 'RIFF' &&
                  b.subarray(8, 12).toString() === 'WEBP'
                : ['GIF87a', 'GIF89a'].includes(b.subarray(0, 6).toString()));
        if (!valid)
          throw new BadRequestException(
            'Nội dung tệp không phải ảnh nền hợp lệ',
          );
      }
    }
    if (dto.teachingDate) {
      const parsed = new Date(dto.teachingDate + 'T00:00:00Z');
      if (
        !/^\d{4}-\d{2}-\d{2}$/.test(dto.teachingDate) ||
        !Number.isFinite(parsed.getTime()) ||
        parsed.toISOString().slice(0, 10) !== dto.teachingDate
      )
        throw new BadRequestException('Ngày dạy không hợp lệ');
    }
    if (new Set(dto.blocks.map((b) => b.id)).size !== dto.blocks.length)
      throw new BadRequestException('Mã khối bị trùng');
    for (const b of dto.blocks) {
      if (
        b.layout &&
        (b.layout.x + b.layout.width > 1000 ||
          b.layout.y + b.layout.height > 700)
      )
        throw new BadRequestException(
          'Khối phải nằm trong trang hoạt động 1000 × 700',
        );
      if (b.url) {
        let url: URL;
        try {
          url = new URL(b.url);
        } catch {
          throw new BadRequestException('URL không hợp lệ');
        }
        if (
          !['http:', 'https:'].includes(url.protocol) ||
          url.username ||
          url.password
        )
          throw new BadRequestException(
            'URL phải là HTTP/HTTPS và không chứa thông tin đăng nhập',
          );
      }
      if (b.type === 'quiz' && b.options.length && b.answer >= b.options.length)
        throw new BadRequestException('Đáp án trắc nghiệm không hợp lệ');
      if (dto.status === 'ready') {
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
            'Hoàn thiện nội dung các khối trước khi đánh dấu sẵn sàng',
          );
      }
    }
    if (dto.status === 'ready' && !dto.blocks.length)
      throw new BadRequestException('Thêm ít nhất một khối nội dung');
    if (
      dto.status === 'ready' &&
      dto.blocks.reduce((sum, b) => sum + b.minutes, 0) > dto.duration
    )
      throw new BadRequestException(
        'Tổng thời lượng các khối vượt thời lượng giáo án',
      );
    return this.db.transaction(async (manager) => {
      const repo = manager.getRepository(PortalRecordEntity);
      const record = id
        ? await repo.findOne({
            where: [
              {
                id,
                kind: 'teacher-plan',
                ownerId: u.userId,
                classId: In(ctx.classIds),
              },
              {
                id,
                kind: 'teacher-plan',
                ownerId: u.userId,
                classId: IsNull(),
              },
            ],
            lock: { mode: 'pessimistic_write' },
          })
        : null;
      if (id && !record)
        throw new NotFoundException('Không tìm thấy giáo án của bạn');
      const pages = dto.pages ?? record?.content.plan?.pages;
      if (
        (dto.editorMode ?? record?.content.plan?.editorMode) === 'elearning' &&
        !pages?.length
      )
        throw new BadRequestException('Bài e-learning cần ít nhất một trang');
      if (pages) {
        const ids = new Set(pages.map((p) => p.id));
        if (
          !pages.length ||
          ids.size !== pages.length ||
          dto.blocks.some((b) => !b.pageId || !ids.has(b.pageId))
        )
          throw new BadRequestException(
            'Mã trang không được trùng và mọi đối tượng phải thuộc một trang',
          );
        if (
          pages.some(
            (p) => dto.blocks.filter((b) => b.pageId === p.id).length > 30,
          )
        )
          throw new BadRequestException('Mỗi trang hỗ trợ tối đa 30 đối tượng');
        if (
          dto.status === 'ready' &&
          pages.some(
            (p) =>
              !p.title.trim() || !dto.blocks.some((b) => b.pageId === p.id),
          )
        )
          throw new BadRequestException(
            'Hoàn thiện tiêu đề và nội dung từng trang',
          );
      }
      if (
        !dto.pages &&
        (dto.editorMode ?? record?.content.plan?.editorMode) === 'activity' &&
        dto.blocks.length > 30
      )
        throw new BadRequestException(
          'Mỗi trang hoạt động hỗ trợ tối đa 30 đối tượng',
        );
      if (dto.revision !== (record?.content.plan?.revision || 0))
        throw new ConflictException(
          'Giáo án đã được cập nhật ở nơi khác. Mở lại bản mới nhất trước khi lưu.',
        );
      const plan = {
        ...dto,
        pages,
        editorMode:
          dto.editorMode ?? record?.content.plan?.editorMode ?? 'lesson',
        appearance: {
          ...defaultAppearance(),
          ...record?.content.plan?.appearance,
          ...Object.fromEntries(
            Object.entries(dto.appearance ?? {}).filter(
              ([, value]) => value !== undefined,
            ),
          ),
        },
        classId,
        title: dto.title.trim() || 'Giáo án chưa đặt tên',
        revision: dto.revision + 1,
      };
      const saved = await repo.save(
        repo.create({
          ...(record ? { id: record.id } : {}),
          scopeBranchId: u.branchId || record?.scopeBranchId,
          classId,
          kind: 'teacher-plan',
          ownerId: u.userId,
          parentId: null,
          createdBy: record?.createdBy || u.userId,
          updatedBy: u.userId,
          content: {
            title: plan.title,
            status: plan.status,
            published: false,
            plan,
          },
        }),
      );
      await manager.query('SELECT pg_notify($1, $2)', [
        LESSON_PROGRESS_CHANNEL,
        JSON.stringify({ planId: saved.id, ownerId: u.userId }),
      ]);
      return { id: saved.id, ...plan, updatedAt: saved.updatedAt };
    });
  }
  async remove(u: JwtPayload, id: string) {
    await this.get(u, id);
    await this.db.transaction(async (manager) => {
      const repo = manager.getRepository(PortalRecordEntity);
      await repo.findOne({
        where: { id, kind: 'teacher-plan', ownerId: u.userId },
        lock: { mode: 'pessimistic_write' },
      });
      const courses = await repo.find({
        where: { parentId: id, kind: 'elearning-course', ownerId: u.userId },
        lock: { mode: 'pessimistic_write' },
      });
      for (const course of courses) {
        course.content = { ...course.content, published: false };
        await repo.save(course);
      }
      await repo.delete({ parentId: id, kind: 'lesson-progress' });
      await repo.delete({ id, kind: 'teacher-plan', ownerId: u.userId });
      await manager.query('SELECT pg_notify($1, $2)', [
        LESSON_PROGRESS_CHANNEL,
        JSON.stringify({ planId: id, ownerId: u.userId }),
      ]);
    });
    return { deleted: true };
  }
}
