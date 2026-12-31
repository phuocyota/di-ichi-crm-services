import { lessonHomeworkProgress } from '../homework/homework-lesson-report';
import { requireManualHomework } from '../homework/homework-lesson.policy';
import {
  HomeworkLessonEntity,
  HomeworkLearnerEntity,
  HomeworkAnswerEntity,
} from '../homework/homework-lesson.entity';
import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { isUUID } from 'class-validator';
import { randomUUID } from 'crypto';
import { mkdir, readFile, writeFile } from 'fs/promises';
import { resolve } from 'path';
import { StudentStatus } from 'src/common/enum/student-status.enum';
import { UserType } from 'src/common/enum/user-type.enum';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { detectImageMime } from 'src/common/utils/image-signature';
import { BaseService } from 'src/common/sql/base.service';
import { DataSource, In, IsNull, Not } from 'typeorm';
import { AttendanceRecordEntity } from '../attendance-record/attendance-record.entity';
import { ClassDocumentEntity } from '../class-document/class-document.entity';
import { ClassStaffEntity } from '../class-staff/class-staff.entity';
import { ClassEntity } from '../class/class.entity';
import { CourseEntity } from '../course/course.entity';
import { DocumentEntity } from '../document/document.entity';
import { EnrollmentEntity } from '../enrollment/enrollment.entity';
import { FileObjectEntity } from '../file-object/file-object.entity';
import { HomeworkSubmissionEntity } from '../homework-submission/homework-submission.entity';
import { HomeworkSubmissionStatus } from '../homework-submission/homework-submission.enum';
import { HomeworkEntity } from '../homework/homework.entity';
import { HomeworkStatus } from '../homework/homework.enum';
import { NotificationEntity } from '../notification/notification.entity';
import { ScheduleEntity } from '../schedule/schedule.entity';
import { CreateScoreDto } from '../score/dto/create-score.dto';
import { ScoreEntity } from '../score/score.entity';
import { StudentCertificateEntity } from '../student-certificate/student-certificate.entity';
import { StudentEntity } from '../student/student.entity';
import { UserAccountEntity } from '../user-account/user-account.entity';
import { UserStatus } from '../user-account/user-account.enum';
import { PortalRecordEntity } from './portal-record.entity';
import {
  PortalAttendanceDto,
  PortalGradeDto,
  PortalHomeworkDto,
  PortalRecordDto,
  PortalSubmissionDto,
} from './portal.dto';
import type { PortalContent } from './portal.types';
import type { PortalSnapshotSection } from './portal.dto';

@Injectable()
export class PortalService extends BaseService {
  constructor(private readonly db: DataSource) {
    super();
  }
  repo<T extends object>(entity: new () => T) {
    return this.db.getRepository(entity);
  }

  async context(jwt: JwtPayload) {
    const user = await this.repo(UserAccountEntity).findOne({
      where: { id: jwt.userId },
      relations: { staff: true, student: true },
    });
    if (!user || user.status !== UserStatus.ACTIVE || user.lockedAt)
      throw new ForbiddenException('Tài khoản không hoạt động');
    const student = jwt.userType === UserType.STUDENT;
    if (
      student
        ? !user.student ||
          user.student.deletedAt ||
          user.student.status !== StudentStatus.ACTIVE
        : jwt.userType !== UserType.TEACHER ||
          !user.staff ||
          user.staff.deletedAt ||
          user.staff.type.trim().toUpperCase() !== 'TEACHER' ||
          user.staff.status.toLowerCase() !== 'active'
    ) {
      throw new ForbiddenException('Tài khoản không thuộc cổng học tập này');
    }
    const links: (EnrollmentEntity | ClassStaffEntity)[] = student
      ? await this.repo(EnrollmentEntity).findBy({
          studentId: user.studentId!,
          isCurrent: true,
        })
      : await this.repo(ClassStaffEntity).findBy({ staffId: user.staffId! });
    const classes = links.length
      ? await this.repo(ClassEntity).findBy({
          id: In(links.map((l) => l.classId)),
          deletedAt: IsNull(),
        })
      : [];
    return { user, student, classIds: classes.map((c) => c.id), classes };
  }
  async scope(jwt: JwtPayload, classId: string, teacher = false) {
    const ctx = await this.context(jwt);
    if ((teacher && ctx.student) || !ctx.classIds.includes(classId))
      throw new ForbiddenException('Bạn không có quyền truy cập lớp này');
    return ctx;
  }
  /** Hồ sơ người dùng cổng; dữ liệu lớp, lịch, bài tập... đọc qua các route GET CRUD theo phạm vi. */
  async profile(jwt: JwtPayload) {
    return this.profileOf(jwt, await this.context(jwt));
  }

  /** Đổi ảnh đại diện của chính người dùng; chỉ nhận JPG, PNG, WEBP theo nội dung tệp. */
  async updateAvatar(
    jwt: JwtPayload,
    file?: { buffer: Buffer; originalname: string; size: number },
  ) {
    if (!file) throw new BadRequestException('Thiếu tệp tải lên');
    const mimetype = detectImageMime(file.buffer);
    if (!mimetype)
      throw new BadRequestException('Ảnh đại diện phải là JPG, PNG hoặc WEBP');
    const saved = await this.upload(jwt, { ...file, mimetype });
    await this.repo(UserAccountEntity).update(jwt.userId, {
      avatarFileId: saved.id,
      updatedBy: jwt.userId,
    });
    return this.profile(jwt);
  }

  /** Record portal (bài giảng, quiz, học liệu, điểm danh...) kèm metadata tệp được tham chiếu. */
  async records(jwt: JwtPayload) {
    const { records, files } = await this.snapshot(jwt, new Set(['records']));
    return { records, files };
  }

  private profileOf(
    jwt: JwtPayload,
    ctx: Awaited<ReturnType<PortalService['context']>>,
  ) {
    const profile = ctx.student ? ctx.user.student! : ctx.user.staff!;
    return {
      id: profile.id,
      userId: ctx.user.id,
      name: profile.name,
      email: ctx.user.email,
      phone: profile.phone,
      avatarFileId: ctx.user.avatarFileId ?? null,
      userType: jwt.userType,
    };
  }

  /**
   * Toàn bộ dữ liệu cổng mà người dùng được xem; dùng nội bộ để kiểm tra quyền tải tệp
   * và dựng GET /portal/records (`sections` giới hạn phần cần truy vấn). Không còn route HTTP.
   */
  async snapshot(
    jwt: JwtPayload,
    sections?: ReadonlySet<PortalSnapshotSection>,
  ) {
    const ctx = await this.context(jwt);
    const ids = ctx.classIds;
    const want = (section: PortalSnapshotSection) =>
      !sections || sections.has(section);
    // Phần phụ thuộc: bài nộp cần danh sách bài tập; điểm danh gộp vào records cần lịch học.
    const needHomework = want('homework') || want('submissions');
    const needSchedules = want('schedules') || want('records');
    const needRecords =
      want('records') || (Boolean(ctx.student) && want('submissions'));
    const enrollments = ids.length
      ? await this.repo(EnrollmentEntity).findBy({
          classId: In(ids),
          isCurrent: true,
        })
      : [];
    const studentIds = ctx.student
      ? [ctx.user.studentId!]
      : [...new Set(enrollments.map((e) => e.studentId))];
    const [
      courses,
      students,
      schedules,
      homework,
      scores,
      certificates,
      records,
      notifications,
      classDocuments,
    ] = await Promise.all([
      want('courses') && ctx.classes.length
        ? this.repo(CourseEntity).findBy({
            id: In(ctx.classes.map((c) => c.courseId)),
          })
        : ([] as CourseEntity[]),
      want('students') && studentIds.length
        ? this.repo(StudentEntity).find({
            where: { id: In(studentIds), deletedAt: IsNull() },
            select: { id: true, name: true, code: true, avatarUrl: true },
          })
        : ([] as StudentEntity[]),
      needSchedules && ids.length
        ? this.repo(ScheduleEntity).find({
            where: { classId: In(ids) },
            relations: { room: true, teacher: true },
            order: { startAt: 'ASC' },
          })
        : ([] as ScheduleEntity[]),
      needHomework && ids.length
        ? this.repo(HomeworkEntity).find({
            where: { classId: In(ids) },
            order: { deadline: 'DESC' },
          })
        : ([] as HomeworkEntity[]),
      want('scores') && ids.length && studentIds.length
        ? this.repo(ScoreEntity).findBy({
            classId: In(ids),
            studentId: In(studentIds),
          })
        : ([] as ScoreEntity[]),
      want('certificates') && studentIds.length
        ? this.repo(StudentCertificateEntity).findBy({
            studentId: In(studentIds),
            ...(!ctx.student
              ? { courseId: In(ctx.classes.map((c) => c.courseId)) }
              : {}),
          })
        : ([] as StudentCertificateEntity[]),
      needRecords && ids.length
        ? this.repo(PortalRecordEntity).find({
            where: {
              classId: In(ids),
              kind: Not(
                In([
                  'teacher-plan',
                  'elearning-course',
                  'elearning-progress',
                  'lesson-progress',
                ]),
              ),
            },
            order: { createdAt: 'DESC' },
          })
        : ([] as PortalRecordEntity[]),
      want('notifications')
        ? this.repo(NotificationEntity).find({
            where: { userId: jwt.userId },
            order: { createdAt: 'DESC' },
            take: 100,
          })
        : ([] as NotificationEntity[]),
      want('documents') && ids.length
        ? this.repo(ClassDocumentEntity).findBy({ classId: In(ids) })
        : ([] as ClassDocumentEntity[]),
    ]);
    const lessonLinks =
      want('homework') && homework.length
        ? await this.repo(HomeworkLessonEntity).findBy({
            homeworkId: In(homework.map((h) => h.id)),
          })
        : [];
    const assignedLearners =
      want('homework') && ctx.student && homework.length
        ? await this.repo(HomeworkLearnerEntity).findBy({
            homeworkId: In(homework.map((h) => h.id)),
            studentId: ctx.user.studentId!,
          })
        : [];
    const assignmentAnswers = assignedLearners.length
      ? await this.repo(HomeworkAnswerEntity).findBy({
          learnerId: In(assignedLearners.map((row) => row.id)),
        })
      : [];
    const submissions =
      want('submissions') && homework.length && studentIds.length
        ? await this.repo(HomeworkSubmissionEntity).findBy({
            homeworkId: In(homework.map((h) => h.id)),
            studentId: In(studentIds),
          })
        : [];
    const documents = classDocuments.length
      ? await this.repo(DocumentEntity).findBy({
          id: In(classDocuments.map((d) => d.documentId)),
        })
      : [];
    const attendance =
      want('records') && schedules.length && studentIds.length
        ? await this.repo(AttendanceRecordEntity).findBy({
            scheduleId: In(schedules.map((s) => s.id)),
            studentId: In(studentIds),
          })
        : [];
    for (const presence of attendance) {
      if (
        !records.some(
          (r) =>
            r.kind === 'attendance' &&
            r.parentId === presence.scheduleId &&
            r.ownerId === presence.studentId,
        )
      ) {
        records.push(
          this.repo(PortalRecordEntity).create({
            id: presence.id,
            classId: schedules.find((s) => s.id === presence.scheduleId)!
              .classId,
            kind: 'attendance',
            parentId: presence.scheduleId,
            ownerId: presence.studentId,
            content: { status: 'present' },
            createdAt: presence.createdAt,
          }),
        );
      }
    }
    const visible = records.filter(
      (r) =>
        !ctx.student ||
        (['lesson', 'quiz', 'exam', 'material', 'discussion'].includes(r.kind)
          ? r.content.published !== false
          : [
              'attempt',
              'progress',
              'submission-files',
              'attendance',
              'feedback',
            ].includes(r.kind) && r.ownerId === ctx.user.studentId),
    );
    return {
      profile: this.profileOf(jwt, ctx),
      classes: ctx.classes,
      courses,
      students,
      enrollments: ctx.student
        ? enrollments.filter((e) => e.studentId === ctx.user.studentId)
        : enrollments,
      schedules: schedules.map((s) => ({
        id: s.id,
        classId: s.classId,
        startAt: s.startAt,
        endAt: s.endAt,
        status: s.status,
        lessonNote: s.lessonNote,
        room: s.room?.name,
        teacher: s.teacher?.name,
      })),
      homework: homework
        .filter(
          (h) =>
            !ctx.student ||
            !lessonLinks.some((link) => link.homeworkId === h.id) ||
            assignedLearners.some((row) => row.homeworkId === h.id),
        )
        .map((h) => {
          const link = lessonLinks.find((item) => item.homeworkId === h.id);
          const learner = assignedLearners.find(
            (row) => row.homeworkId === h.id,
          );
          const summary =
            link && learner
              ? lessonHomeworkProgress(
                  link.snapshot,
                  assignmentAnswers.filter(
                    (answer) => answer.learnerId === learner.id,
                  ),
                )
              : null;
          return {
            ...h,
            lessonPlanId: link?.lessonPlanId || null,
            ...(summary
              ? {
                  lessonProgress: {
                    total: summary.total,
                    answered: summary.answered,
                    correct: summary.correct,
                    incorrect: summary.incorrect,
                    score: summary.score,
                    firstViewedAt: learner!.firstViewedAt,
                  },
                }
              : {}),
          };
        }),
      submissions: submissions.map((s) =>
        ctx.student &&
        !records.some(
          (r) =>
            r.kind === 'submission-files' &&
            r.parentId === s.id &&
            r.content.returned,
        )
          ? { ...s, score: null, maxScore: null, note: null }
          : s,
      ),
      scores,
      certificates,
      documents,
      classDocuments,
      notifications,
      files: await this.repo(FileObjectEntity).find({
        where: {
          id: In([
            ...new Set(
              [
                ...documents.map((d) => d.fileId),
                ...certificates.map((c) => c.fileId),
                ...visible.flatMap((r) => [
                  r.content.fileId,
                  ...(r.content.fileIds || []),
                ]),
              ].filter(
                (id): id is string => typeof id === 'string' && isUUID(id),
              ),
            ),
          ]),
        },
        select: { id: true, fileName: true, mimeType: true, sizeBytes: true },
      }),
      records: visible.map((r) => this.publicRecord(r, ctx.student)),
    };
  }
  publicRecord(record: PortalRecordEntity, student: boolean) {
    if (!student || !['quiz', 'exam', 'attempt'].includes(record.kind))
      return record;
    const content = { ...record.content };
    if (record.kind !== 'attempt')
      content.questions = (content.questions || []).map((q) => ({
        prompt: q.prompt,
        options: q.options,
      }));
    else if (!content.submittedAt) {
      delete content.score;
      delete content.correct;
    }
    return { ...record, content, serverNow: new Date().toISOString() };
  }
  async saveRecord(jwt: JwtPayload, dto: PortalRecordDto, id?: string) {
    const ctx = await this.scope(jwt, dto.classId, dto.kind !== 'discussion');
    let record = id
      ? await this.repo(PortalRecordEntity).findOneBy({
          id,
          classId: dto.classId,
        })
      : null;
    if (id && !record) throw new NotFoundException();
    if (
      record &&
      (record.kind !== dto.kind ||
        (ctx.student && record.createdBy !== jwt.userId))
    )
      throw new ForbiddenException();
    const input = dto.content;
    const text = (value: unknown, max = 20000) => {
      if (typeof value !== 'string' || value.length > max)
        throw new BadRequestException('Nội dung không hợp lệ');
      return value.trim();
    };
    const content: PortalContent = {
      title: text(input.title, 300),
      body: text(input.body ?? ''),
    };
    if (!content.title) throw new BadRequestException('Vui lòng nhập tiêu đề');
    if (input.published !== undefined && typeof input.published !== 'boolean')
      throw new BadRequestException('Trạng thái hiển thị không hợp lệ');
    if (!ctx.student) content.published = input.published !== false;
    if (['lesson', 'material'].includes(dto.kind)) {
      if (input.fileId && typeof input.fileId !== 'string')
        throw new BadRequestException('Tệp không hợp lệ');
      if (typeof input.fileId === 'string')
        await this.ownFiles(jwt, [input.fileId]);
      content.fileId = typeof input.fileId === 'string' ? input.fileId : null;
      if (
        input.url &&
        (typeof input.url !== 'string' || !/^https?:\/\//i.test(input.url))
      )
        throw new BadRequestException('URL phải dùng HTTP hoặc HTTPS');
      content.url = text(input.url ?? '', 2000);
    }
    if (['quiz', 'exam'].includes(dto.kind)) {
      if (
        typeof input.duration !== 'number' ||
        !Number.isInteger(input.duration) ||
        input.duration < 1 ||
        input.duration > 180
      )
        throw new BadRequestException('Thời lượng từ 1 đến 180 phút');
      if (
        !Array.isArray(input.questions) ||
        !input.questions.length ||
        input.questions.length > 100
      )
        throw new BadRequestException('Cần từ 1 đến 100 câu hỏi');
      content.duration = input.duration;
      for (const key of ['opensAt', 'closesAt'] as const) {
        const value = input[key];
        if (
          value &&
          (typeof value !== 'string' || !Number.isFinite(Date.parse(value)))
        )
          throw new BadRequestException('Thời gian mở/đóng không hợp lệ');
        content[key] = typeof value === 'string' ? value : null;
      }
      if (
        content.opensAt &&
        content.closesAt &&
        Date.parse(content.opensAt) >= Date.parse(content.closesAt)
      )
        throw new BadRequestException('Giờ đóng phải sau giờ mở');
      content.questions = input.questions.map((raw: unknown) => {
        if (!raw || typeof raw !== 'object')
          throw new BadRequestException('Câu hỏi không hợp lệ');
        const q = raw as Record<string, unknown>;
        if (
          !q ||
          !Array.isArray(q.options) ||
          q.options.length < 2 ||
          q.options.length > 8 ||
          typeof q.answer !== 'number' ||
          !Number.isInteger(q.answer) ||
          q.answer < 0 ||
          q.answer >= q.options.length
        )
          throw new BadRequestException('Đáp án không hợp lệ');
        return {
          prompt: text(q.prompt, 2000),
          options: q.options.map((o: unknown) => text(o, 1000)),
          answer: q.answer,
        };
      });
      if (
        record &&
        (await this.repo(PortalRecordEntity).existsBy({
          kind: 'attempt',
          parentId: id,
        }))
      )
        throw new BadRequestException('Đề đã có lượt làm; hãy tạo đề mới');
    }
    if (dto.kind === 'feedback') {
      if (
        !dto.ownerId ||
        !(await this.repo(EnrollmentEntity).existsBy({
          classId: dto.classId,
          studentId: dto.ownerId,
          isCurrent: true,
        }))
      )
        throw new BadRequestException('Học sinh không thuộc lớp');
    }
    if (dto.kind === 'report') {
      if (
        !dto.parentId ||
        !(await this.repo(ScheduleEntity).existsBy({
          id: dto.parentId,
          classId: dto.classId,
        }))
      )
        throw new BadRequestException('Buổi học không thuộc lớp');
    }
    record = this.repo(PortalRecordEntity).create({
      ...record,
      kind: dto.kind,
      classId: dto.classId,
      ownerId:
        dto.kind === 'feedback'
          ? dto.ownerId
          : ctx.student
            ? ctx.user.studentId
            : null,
      parentId: dto.parentId || null,
      content,
      createdBy: record?.createdBy || jwt.userId,
      updatedBy: jwt.userId,
    });
    return this.db.transaction(async (manager) => {
      const repo = manager.getRepository(PortalRecordEntity);
      if (id) {
        const current = await repo.findOne({
          where: { id },
          lock: { mode: 'pessimistic_write' },
        });
        if (!current) throw new NotFoundException();
        if (
          ['quiz', 'exam'].includes(dto.kind) &&
          (await repo.existsBy({ kind: 'attempt', parentId: id }))
        )
          throw new BadRequestException('Đề đã có lượt làm; hãy tạo đề mới');
      }
      return repo.save(record);
    });
  }
  async deleteRecord(jwt: JwtPayload, id: string) {
    const r = await this.record(id);
    const ctx = await this.scope(jwt, r.classId);
    if (
      ![
        'lesson',
        'quiz',
        'exam',
        'discussion',
        'material',
        'report',
        'feedback',
      ].includes(r.kind) ||
      (ctx.student && (r.kind !== 'discussion' || r.createdBy !== jwt.userId))
    )
      throw new ForbiddenException();
    return this.db.transaction(async (manager) => {
      const repo = manager.getRepository(PortalRecordEntity);
      await repo.findOne({
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (await repo.existsBy({ parentId: id }))
        throw new BadRequestException(
          'Nội dung đã được sử dụng; không thể xóa',
        );
      await repo.delete(id);
      return { id };
    });
  }
  async record(id: string) {
    const r = await this.repo(PortalRecordEntity).findOneBy({ id });
    if (!r || !r.classId) throw new NotFoundException();
    return { ...r, classId: r.classId };
  }
  async homework(jwt: JwtPayload, dto: PortalHomeworkDto, id?: string) {
    await this.scope(jwt, dto.classId, true);
    if (!dto.title.trim() || !Number.isFinite(Date.parse(dto.deadline)))
      throw new BadRequestException('Tiêu đề hoặc hạn nộp không hợp lệ');
    if (id) await requireManualHomework(this.db.manager, id);
    const old = id
      ? await this.repo(HomeworkEntity).findOneBy({ id, classId: dto.classId })
      : null;
    if (id && !old) throw new NotFoundException();
    return this.repo(HomeworkEntity).save(
      this.repo(HomeworkEntity).create({
        ...old,
        ...dto,
        status: old?.status ?? HomeworkStatus.ASSIGNED,
        createdBy: old?.createdBy || jwt.userId,
        updatedBy: jwt.userId,
      }),
    );
  }
  async submit(jwt: JwtPayload, id: string, dto: PortalSubmissionDto) {
    await requireManualHomework(this.db.manager, id);
    const hw = await this.repo(HomeworkEntity).findOneBy({ id });
    if (!hw) throw new NotFoundException();
    const ctx = await this.scope(jwt, hw.classId);
    if (!ctx.student || hw.status !== HomeworkStatus.ASSIGNED)
      throw new ForbiddenException('Bài tập không nhận bài nộp');
    await this.ownFiles(jwt, dto.fileIds);
    return this.db.transaction(async (manager) => {
      // Serialize submissions per homework to keep one durable submission and attachment record.
      await manager
        .getRepository(HomeworkEntity)
        .findOne({ where: { id }, lock: { mode: 'pessimistic_write' } });
      const repo = manager.getRepository(HomeworkSubmissionEntity);
      const old = await repo.findOneBy({
        homeworkId: id,
        studentId: ctx.user.studentId!,
      });
      const meta = old
        ? await manager
            .getRepository(PortalRecordEntity)
            .findOneBy({ kind: 'submission-files', parentId: old.id })
        : null;
      if (meta?.content.returned)
        throw new BadRequestException('Bài đã trả; không thể nộp lại');
      const text =
        dto.note === undefined
          ? (meta?.content.text ?? (old?.markedBy ? '' : (old?.note ?? '')))
          : dto.note;
      if (!dto.fileIds.length && !text.trim())
        throw new BadRequestException('Cần nội dung hoặc tệp bài nộp');
      const submission = await repo.save(
        repo.create({
          ...old,
          homeworkId: id,
          studentId: ctx.user.studentId!,
          submittedAt: new Date(),
          status:
            Date.now() > Date.parse(String(hw.deadline))
              ? HomeworkSubmissionStatus.LATE
              : HomeworkSubmissionStatus.SUBMITTED,
          score: null,
          maxScore: null,
          markedBy: null,
          note: text,
          createdBy: jwt.userId,
        }),
      );
      await manager.getRepository(PortalRecordEntity).save({
        ...meta,
        classId: hw.classId,
        kind: 'submission-files',
        parentId: submission.id,
        ownerId: ctx.user.studentId!,
        content: { fileIds: dto.fileIds, text, returned: false },
        createdBy: jwt.userId,
      });
      return submission;
    });
  }
  async grade(jwt: JwtPayload, id: string, dto: PortalGradeDto) {
    const sub = await this.repo(HomeworkSubmissionEntity).findOneBy({ id });
    if (!sub) throw new NotFoundException();
    const hw = await this.repo(HomeworkEntity).findOneBy({
      id: sub.homeworkId,
    });
    if (!hw) throw new NotFoundException('Bài tập không còn tồn tại');
    await this.scope(jwt, hw.classId, true);
    await requireManualHomework(this.db.manager, hw.id);
    return this.db.transaction(async (manager) => {
      const locked = await manager.getRepository(HomeworkEntity).findOne({
        where: { id: hw.id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!locked) throw new NotFoundException('Bài tập không còn tồn tại');
      const submissions = manager.getRepository(HomeworkSubmissionEntity);
      const current = await submissions.findOneBy({ id });
      if (!current) throw new NotFoundException('Bài nộp không còn tồn tại');
      const repo = manager.getRepository(PortalRecordEntity);
      const meta = await repo.findOneBy({
        kind: 'submission-files',
        parentId: id,
      });
      await submissions.save({
        ...current,
        score: dto.score,
        maxScore: 100,
        note: dto.note,
        markedBy: jwt.userId,
        updatedBy: jwt.userId,
      });
      await repo.save({
        ...meta,
        classId: hw.classId,
        kind: 'submission-files',
        parentId: id,
        ownerId: sub.studentId,
        content: { ...meta?.content, returned: dto.returned },
        createdBy: meta?.createdBy || jwt.userId,
      });
      return { id };
    });
  }
  async saveScore(jwt: JwtPayload, dto: CreateScoreDto, id?: string) {
    const ctx = await this.scope(jwt, dto.classId, true);
    if (
      !(await this.repo(EnrollmentEntity).existsBy({
        classId: dto.classId,
        studentId: dto.studentId,
        isCurrent: true,
      }))
    )
      throw new ForbiddenException('Học sinh không thuộc lớp');
    if (dto.maxScore <= 0 || dto.score > dto.maxScore)
      throw new BadRequestException('Điểm phải nằm trong thang điểm');
    if (
      dto.scheduleId &&
      !(await this.repo(ScheduleEntity).existsBy({
        id: dto.scheduleId,
        classId: dto.classId,
      }))
    )
      throw new BadRequestException('Buổi học không thuộc lớp');
    const old = id
      ? await this.repo(ScoreEntity).findOneBy({ id, classId: dto.classId })
      : null;
    if (id && !old) throw new NotFoundException();
    return this.repo(ScoreEntity).save(
      this.repo(ScoreEntity).create({
        ...old,
        ...dto,
        teacherId: ctx.user.staffId!,
        createdBy: old?.createdBy || jwt.userId,
        updatedBy: jwt.userId,
      }),
    );
  }
  async attendance(jwt: JwtPayload, id: string, dto: PortalAttendanceDto) {
    const schedule = await this.repo(ScheduleEntity).findOneBy({ id });
    if (!schedule) throw new NotFoundException();
    await this.scope(jwt, schedule.classId, true);
    if (
      !(await this.repo(EnrollmentEntity).existsBy({
        studentId: dto.studentId,
        classId: schedule.classId,
        isCurrent: true,
      }))
    )
      throw new ForbiddenException();
    return this.db.transaction(async (manager) => {
      await manager
        .getRepository(ScheduleEntity)
        .findOne({ where: { id }, lock: { mode: 'pessimistic_write' } });
      const records = manager.getRepository(PortalRecordEntity);
      const old = await records.findOneBy({
        kind: 'attendance',
        parentId: id,
        ownerId: dto.studentId,
      });
      await records.save({
        ...old,
        kind: 'attendance',
        classId: schedule.classId,
        parentId: id,
        ownerId: dto.studentId,
        content: { status: dto.status },
        createdBy: jwt.userId,
      });
      const legacy = manager.getRepository(AttendanceRecordEntity);
      if (['present', 'late'].includes(dto.status)) {
        const existing = await legacy.findOneBy({
          scheduleId: id,
          studentId: dto.studentId,
        });
        await legacy.save({
          ...existing,
          scheduleId: id,
          studentId: dto.studentId,
          checkedInAt: new Date(),
          createdBy: jwt.userId,
        });
      } else await legacy.delete({ scheduleId: id, studentId: dto.studentId });
      return { status: dto.status };
    });
  }
  async startAttempt(jwt: JwtPayload, id: string) {
    const quiz = await this.record(id);
    const ctx = await this.scope(jwt, quiz.classId);
    if (
      !ctx.student ||
      !['quiz', 'exam'].includes(quiz.kind) ||
      quiz.content.published === false
    )
      throw new ForbiddenException();
    return this.db.transaction(async (manager) => {
      await manager
        .getRepository(PortalRecordEntity)
        .findOne({ where: { id }, lock: { mode: 'pessimistic_write' } });
      const repo = manager.getRepository(PortalRecordEntity);
      const attempts = await repo.findBy({
        kind: 'attempt',
        parentId: id,
        ownerId: ctx.user.studentId!,
      });
      const active = attempts.find((a) => !a.content.submittedAt);
      if (active) return this.publicRecord(active, true);
      if (
        (quiz.content.opensAt &&
          Date.now() < Date.parse(quiz.content.opensAt)) ||
        (quiz.content.closesAt &&
          Date.now() >= Date.parse(quiz.content.closesAt))
      )
        throw new BadRequestException('Chưa đến giờ hoặc đã hết giờ làm bài');
      if (!quiz.content.duration || !quiz.content.questions?.length)
        throw new BadRequestException('Đề chưa có nội dung hợp lệ');
      const expires = Math.min(
        Date.now() + quiz.content.duration * 60000,
        quiz.content.closesAt ? Date.parse(quiz.content.closesAt) : Infinity,
      );
      const record = await repo.save(
        repo.create({
          classId: quiz.classId,
          kind: 'attempt',
          parentId: id,
          ownerId: ctx.user.studentId!,
          content: {
            startedAt: new Date().toISOString(),
            expiresAt: new Date(expires).toISOString(),
            answers: [],
          },
          createdBy: jwt.userId,
        }),
      );
      return this.publicRecord(record, true);
    });
  }
  async answers(
    jwt: JwtPayload,
    id: string,
    answers: number[],
    submit: boolean,
  ) {
    const initial = await this.record(id);
    const ctx = await this.scope(jwt, initial.classId);
    if (
      !ctx.student ||
      initial.kind !== 'attempt' ||
      initial.ownerId !== ctx.user.studentId
    )
      throw new ForbiddenException();
    return this.db.transaction(async (manager) => {
      const repo = manager.getRepository(PortalRecordEntity);
      const attempt = await repo.findOneOrFail({
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (attempt.content.submittedAt) return this.publicRecord(attempt, true);
      const quiz = await repo.findOneByOrFail({ id: attempt.parentId! });
      const questions = quiz.content.questions;
      if (!questions?.length || !attempt.content.expiresAt)
        throw new BadRequestException('Lượt làm bài không hợp lệ');
      if (
        answers.length > questions.length ||
        answers.some((a, i) => a < -1 || a >= questions[i].options.length)
      )
        throw new BadRequestException('Câu trả lời không hợp lệ');
      const expired = Date.now() > Date.parse(attempt.content.expiresAt);
      const savedAnswers = expired ? attempt.content.answers || [] : answers;
      attempt.content = { ...attempt.content, answers: savedAnswers };
      if (submit || expired) {
        const correct = questions.filter(
          (q, i) => savedAnswers[i] === q.answer,
        ).length;
        Object.assign(attempt.content, {
          submittedAt: new Date().toISOString(),
          correct,
          total: questions.length,
          score: Math.round((correct * 100) / questions.length),
        });
      }
      return this.publicRecord(await repo.save(attempt), true);
    });
  }
  async progress(jwt: JwtPayload, id: string, percent: number) {
    const lesson = await this.record(id);
    const ctx = await this.scope(jwt, lesson.classId);
    if (
      !ctx.student ||
      lesson.kind !== 'lesson' ||
      lesson.content.published === false
    )
      throw new ForbiddenException();
    return this.db.transaction(async (manager) => {
      await manager
        .getRepository(PortalRecordEntity)
        .findOne({ where: { id }, lock: { mode: 'pessimistic_write' } });
      const repo = manager.getRepository(PortalRecordEntity);
      const old = await repo.findOneBy({
        kind: 'progress',
        parentId: id,
        ownerId: ctx.user.studentId!,
      });
      return repo.save({
        ...old,
        classId: lesson.classId,
        kind: 'progress',
        parentId: id,
        ownerId: ctx.user.studentId!,
        content: { percent: Math.max(percent, old?.content.percent || 0) },
        createdBy: jwt.userId,
      });
    });
  }
  async ownFiles(jwt: JwtPayload, ids: string[]) {
    if (ids.length > 10 || new Set(ids).size !== ids.length)
      throw new BadRequestException('Tối đa 10 tệp');
    for (const id of ids)
      if (
        typeof id !== 'string' ||
        !isUUID(id) ||
        !(await this.repo(FileObjectEntity).existsBy({
          id,
          uploadedBy: jwt.userId,
        }))
      )
        throw new ForbiddenException('Tệp không thuộc tài khoản');
  }
  async upload(
    jwt: JwtPayload,
    file?: {
      buffer: Buffer;
      originalname: string;
      mimetype: string;
      size: number;
    },
  ) {
    await this.context(jwt);
    if (!file) throw new BadRequestException('Thiếu tệp tải lên');
    const key = randomUUID();
    const dir = resolve(process.env.PORTAL_UPLOAD_DIR || 'uploads/portal');
    await mkdir(dir, { recursive: true });
    await writeFile(resolve(dir, key), file.buffer);
    return this.repo(FileObjectEntity).save(
      this.repo(FileObjectEntity).create({
        fileName: file.originalname.replace(/[\r\n\\/]/g, '_'),
        mimeType: file.mimetype,
        sizeBytes: file.size,
        storageKey: `portal/${key}`,
        uploadedBy: jwt.userId,
        createdBy: jwt.userId,
      }),
    );
  }
  async file(jwt: JwtPayload, id: string) {
    const ctx = await this.context(jwt);
    const file = await this.repo(FileObjectEntity).findOneBy({ id });
    if (!file) throw new NotFoundException();
    if (file.uploadedBy !== jwt.userId) {
      const data = await this.snapshot(jwt);
      const courses = ctx.classIds.length
        ? await this.repo(PortalRecordEntity).findBy({
            kind: 'elearning-course',
            classId: In(ctx.classIds),
          })
        : [];
      const courseImage = courses.some(
        (c) =>
          c.content.published &&
          c.content.plan?.appearance?.backgroundFileId === id,
      );
      const sharedPlanImage =
        ctx.student && ctx.classIds.length
          ? await this.repo(PortalRecordEntity)
              .createQueryBuilder('r')
              .where('r.kind = :kind', { kind: 'teacher-plan' })
              .andWhere('r.classId IN (:...classIds)', {
                classIds: ctx.classIds,
              })
              .andWhere("r.content->>'status' = :status", { status: 'ready' })
              .andWhere(
                "COALESCE(r.content->'plan'->>'editorMode', 'lesson') <> :mode",
                { mode: 'elearning' },
              )
              .andWhere(
                "r.content->'plan'->'appearance'->>'backgroundFileId' = :id",
                { id },
              )
              .getExists()
          : false;
      const homeworkImage =
        ctx.student && ctx.classIds.length
          ? await this.repo(HomeworkLessonEntity)
              .createQueryBuilder('lesson')
              .innerJoin(HomeworkEntity, 'hw', 'hw.id = lesson.homeworkId')
              .innerJoin(
                HomeworkLearnerEntity,
                'learner',
                'learner.homeworkId = hw.id AND learner.studentId = :studentId',
                { studentId: ctx.user.studentId },
              )
              .where('hw.classId IN (:...classes)', { classes: ctx.classIds })
              .andWhere(
                "lesson.snapshot->'appearance'->>'backgroundFileId' = :fileId",
                { fileId: id },
              )
              .getExists()
          : false;
      if (
        !homeworkImage &&
        !sharedPlanImage &&
        !courseImage &&
        !data.documents.some((d) => d.fileId === id) &&
        !data.certificates.some((c) => c.fileId === id) &&
        !data.records.some(
          (r) => r.content.fileId === id || r.content.fileIds?.includes(id),
        )
      )
        throw new ForbiddenException();
    }
    if (/^https?:\/\//i.test(file.storageKey))
      return { url: file.storageKey, name: file.fileName };
    if (!/^portal\/[0-9a-f-]{36}$/i.test(file.storageKey))
      throw new NotFoundException('Tệp cũ chưa có URL tải được cấu hình');
    try {
      return {
        buffer: await readFile(
          resolve(
            process.env.PORTAL_UPLOAD_DIR || 'uploads/portal',
            file.storageKey.slice(7),
          ),
        ),
        name: file.fileName,
      };
    } catch {
      throw new NotFoundException('Không tìm thấy tệp trên máy chủ');
    }
  }
  async readNotification(jwt: JwtPayload, id: string) {
    await this.context(jwt);
    const result = await this.repo(NotificationEntity).update(
      { id, userId: jwt.userId },
      { readAt: new Date() },
    );
    if (!result.affected) throw new NotFoundException();
    return { id };
  }
}
