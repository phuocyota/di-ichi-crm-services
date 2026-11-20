import { Injectable } from '@nestjs/common';
import { StudentStatus } from 'src/common/enum/student-status.enum';
import { UserType } from 'src/common/enum/user-type.enum';
import { CrmService } from 'src/crm/crm.service';
import type {
  Payload,
  ResourcePolicy,
  ScopedReadContext,
} from 'src/crm/resource-policy';
import { EntityManager, In } from 'typeorm';
import { ClassDocumentEntity } from '../class-document/class-document.entity';
import { ClassStaffEntity } from '../class-staff/class-staff.entity';
import { ClassEntity } from '../class/class.entity';
import { EnrollmentEntity } from '../enrollment/enrollment.entity';
import { FileObjectEntity } from '../file-object/file-object.entity';
import { lessonHomeworkProgress } from '../homework/homework-lesson-report';
import {
  HomeworkAnswerEntity,
  HomeworkLearnerEntity,
  HomeworkLessonEntity,
} from '../homework/homework-lesson.entity';
import { HomeworkEntity } from '../homework/homework.entity';
import { RoomEntity } from '../room/room.entity';
import { StaffEntity } from '../staff/staff.entity';
import { StudentEntity } from '../student/student.entity';
import { UserAccountEntity } from '../user-account/user-account.entity';
import { PortalRecordEntity } from './portal-record.entity';

const isStudent = (context: ScopedReadContext) =>
  context.user.userType === UserType.STUDENT;

/** Subquery id học viên của tài khoản đăng nhập (cổng học viên). */
function ownStudentId({ qb, user }: ScopedReadContext) {
  qb.setParameter('scopeUserId', user.userId);
  return qb
    .subQuery()
    .select('scopeOwnAccount.studentId')
    .from(UserAccountEntity, 'scopeOwnAccount')
    .where('scopeOwnAccount.id = :scopeUserId')
    .getQuery();
}

/**
 * Subquery id lớp của người đăng nhập, cùng điều kiện với cổng học tập:
 * giáo viên được phân công (nhân sự còn hoạt động) hoặc học viên đang học (học viên còn hoạt động); lớp chưa xóa.
 */
export function memberClassIds(context: ScopedReadContext) {
  const { qb, user } = context;
  qb.setParameter('scopeUserId', user.userId);
  if (isStudent(context)) {
    qb.setParameter('scopeActiveStudent', StudentStatus.ACTIVE);
    return qb
      .subQuery()
      .select('scopeEnrollment.classId')
      .from(EnrollmentEntity, 'scopeEnrollment')
      .innerJoin(
        UserAccountEntity,
        'scopeAccount',
        'scopeAccount.studentId = scopeEnrollment.studentId AND scopeAccount.id = :scopeUserId',
      )
      .innerJoin(
        StudentEntity,
        'scopeStudent',
        'scopeStudent.id = scopeEnrollment.studentId AND scopeStudent.deletedAt IS NULL AND scopeStudent.status = :scopeActiveStudent',
      )
      .innerJoin(
        ClassEntity,
        'scopeClass',
        'scopeClass.id = scopeEnrollment.classId AND scopeClass.deletedAt IS NULL',
      )
      .where('scopeEnrollment.isCurrent = true')
      .getQuery();
  }
  return qb
    .subQuery()
    .select('scopeClassStaff.classId')
    .from(ClassStaffEntity, 'scopeClassStaff')
    .innerJoin(
      UserAccountEntity,
      'scopeAccount',
      'scopeAccount.staffId = scopeClassStaff.staffId AND scopeAccount.id = :scopeUserId',
    )
    .innerJoin(
      StaffEntity,
      'scopeStaff',
      "scopeStaff.id = scopeClassStaff.staffId AND scopeStaff.deletedAt IS NULL AND LOWER(scopeStaff.status) = 'active'",
    )
    .innerJoin(
      ClassEntity,
      'scopeClass',
      'scopeClass.id = scopeClassStaff.classId AND scopeClass.deletedAt IS NULL',
    )
    .getQuery();
}

/** Học viên đang học các lớp của người đăng nhập (học viên: chỉ chính mình). */
function visibleStudentIds(context: ScopedReadContext) {
  if (isStudent(context)) return ownStudentId(context);
  return context.qb
    .subQuery()
    .select('scopeLearner.studentId')
    .from(EnrollmentEntity, 'scopeLearner')
    .where(
      `scopeLearner.classId IN ${memberClassIds(context)} AND scopeLearner.isCurrent = true`,
    )
    .getQuery();
}

/** Lọc `alias.<column> IN (lớp của người đăng nhập)`. */
const byClass =
  (column = 'classId'): ResourcePolicy['scopeRead'] =>
  (context) => {
    context.qb.andWhere(
      `${context.alias}.${column} IN ${memberClassIds(context)}`,
    );
  };

/** Lọc theo lớp; học viên chỉ thấy dòng của chính mình. */
const byClassAndOwnStudent: ResourcePolicy['scopeRead'] = (context) => {
  context.qb.andWhere(`${context.alias}.classId IN ${memberClassIds(context)}`);
  if (isStudent(context))
    context.qb.andWhere(
      `${context.alias}.studentId IN ${ownStudentId(context)}`,
    );
};

const ids = (rows: Payload[], key: string) => [
  ...new Set(
    rows.flatMap((row) => (typeof row[key] === 'string' ? [row[key]] : [])),
  ),
];

/** Gắn tên tệp (fileName) cho các dòng có fileId để nút tải hiển thị đúng tên. */
async function withFileNames(rows: Payload[], manager: EntityManager) {
  const fileIds = ids(rows, 'fileId');
  const files = fileIds.length
    ? await manager.getRepository(FileObjectEntity).find({
        where: { id: In(fileIds) },
        select: { id: true, fileName: true },
      })
    : [];
  for (const row of rows)
    row.fileName = files.find((file) => file.id === row.fileId)?.fileName;
}

/** Phạm vi đọc GET CRUD của giáo viên và học viên cho cổng học tập. */
@Injectable()
export class PortalReadScopePolicies {
  constructor(crm: CrmService) {
    const policies: Record<string, ResourcePolicy> = {
      class: {
        scopeRead: (context) => {
          context.qb.andWhere(
            `${context.alias}.id IN ${memberClassIds(context)} AND ${context.alias}.deletedAt IS NULL`,
          );
        },
      },
      course: {
        scopeRead: (context) => {
          const classes = context.qb
            .subQuery()
            .select('scopeCourseClass.courseId')
            .from(ClassEntity, 'scopeCourseClass')
            .where(`scopeCourseClass.id IN ${memberClassIds(context)}`)
            .getQuery();
          context.qb.andWhere(`${context.alias}.id IN ${classes}`);
        },
      },
      enrollment: { scopeRead: byClassAndOwnStudent },
      // Học viên: chỉ người cùng phạm vi (học viên: chính mình), không trả dữ liệu cá nhân.
      student: {
        scopedReadFields: ['code', 'name', 'avatarUrl', 'status'],
        scopeRead: (context) => {
          context.qb.andWhere(
            `${context.alias}.id IN ${visibleStudentIds(context)} AND ${context.alias}.deletedAt IS NULL`,
          );
        },
      },
      // Lịch: kèm tên phòng/giáo viên để không phải mở quyền đọc room/staff.
      schedule: {
        scopeRead: byClass(),
        presentScopedRead: async (rows, { manager }) => {
          const roomIds = ids(rows, 'roomId');
          const staffIds = ids(rows, 'teacherId');
          const [rooms, staff] = await Promise.all([
            roomIds.length
              ? manager.getRepository(RoomEntity).find({
                  where: { id: In(roomIds) },
                  select: { id: true, name: true },
                })
              : ([] as RoomEntity[]),
            staffIds.length
              ? manager.getRepository(StaffEntity).find({
                  where: { id: In(staffIds) },
                  select: { id: true, name: true },
                })
              : ([] as StaffEntity[]),
          ]);
          for (const row of rows) {
            row.room = rooms.find((room) => room.id === row.roomId)?.name;
            row.teacher = staff.find((item) => item.id === row.teacherId)?.name;
          }
        },
      },
      // Bài tập: học viên chỉ thấy bài theo giáo án được giao cho mình; kèm giáo án và tiến độ.
      homework: {
        scopeRead: (context) => {
          context.qb.andWhere(
            `${context.alias}.classId IN ${memberClassIds(context)}`,
          );
          if (!isStudent(context)) return;
          const linked = context.qb
            .subQuery()
            .select('scopeLink.homeworkId')
            .from(HomeworkLessonEntity, 'scopeLink')
            .getQuery();
          const assigned = context.qb
            .subQuery()
            .select('scopeAssigned.homeworkId')
            .from(HomeworkLearnerEntity, 'scopeAssigned')
            .where(`scopeAssigned.studentId IN ${ownStudentId(context)}`)
            .getQuery();
          context.qb.andWhere(
            `(${context.alias}.id NOT IN ${linked} OR ${context.alias}.id IN ${assigned})`,
          );
        },
        presentScopedRead: async (rows, context) => {
          const { manager } = context;
          const homeworkIds = ids(rows, 'id');
          const links = homeworkIds.length
            ? await manager
                .getRepository(HomeworkLessonEntity)
                .findBy({ homeworkId: In(homeworkIds) })
            : [];
          const account = isStudent(context)
            ? await manager
                .getRepository(UserAccountEntity)
                .findOneBy({ id: context.user.userId })
            : null;
          const learners =
            account?.studentId && links.length
              ? await manager.getRepository(HomeworkLearnerEntity).findBy({
                  homeworkId: In(links.map((link) => link.homeworkId)),
                  studentId: account.studentId,
                })
              : [];
          const answers = learners.length
            ? await manager.getRepository(HomeworkAnswerEntity).findBy({
                learnerId: In(learners.map((learner) => learner.id)),
              })
            : [];
          for (const row of rows) {
            const link = links.find((item) => item.homeworkId === row.id);
            row.lessonPlanId = link?.lessonPlanId ?? null;
            const learner = learners.find((item) => item.homeworkId === row.id);
            if (!link || !learner) continue;
            const summary = lessonHomeworkProgress(
              link.snapshot,
              answers.filter((answer) => answer.learnerId === learner.id),
            );
            row.lessonProgress = {
              total: summary.total,
              answered: summary.answered,
              correct: summary.correct,
              incorrect: summary.incorrect,
              score: summary.score,
              firstViewedAt: learner.firstViewedAt,
            };
          }
        },
      },
      // Bài nộp: học viên chỉ thấy của mình; điểm ẩn cho tới khi giáo viên trả bài (như cổng học tập).
      homeworkSubmission: {
        scopeRead: (context) => {
          const homework = context.qb
            .subQuery()
            .select('scopeHomework.id')
            .from(HomeworkEntity, 'scopeHomework')
            .where(`scopeHomework.classId IN ${memberClassIds(context)}`)
            .getQuery();
          context.qb.andWhere(`${context.alias}.homeworkId IN ${homework}`);
          if (isStudent(context))
            context.qb.andWhere(
              `${context.alias}.studentId IN ${ownStudentId(context)}`,
            );
        },
        presentScopedRead: async (rows, context) => {
          if (!isStudent(context) || !rows.length) return;
          const files = await context.manager
            .getRepository(PortalRecordEntity)
            .findBy({
              kind: 'submission-files',
              parentId: In(ids(rows, 'id')),
            });
          // Điểm và nhận xét chỉ hiện khi giáo viên đã trả bài.
          for (const row of rows)
            if (
              !files.some(
                (record) =>
                  record.parentId === row.id && record.content.returned,
              )
            )
              Object.assign(row, { score: null, maxScore: null, note: null });
        },
      },
      score: { scopeRead: byClassAndOwnStudent },
      // Chứng chỉ: học viên xem của mình; giáo viên xem của học viên lớp mình trong khóa của lớp.
      studentCertificate: {
        scopeRead: (context) => {
          context.qb.andWhere(
            `${context.alias}.studentId IN ${visibleStudentIds(context)}`,
          );
          if (isStudent(context)) return;
          const courses = context.qb
            .subQuery()
            .select('scopeCertificateClass.courseId')
            .from(ClassEntity, 'scopeCertificateClass')
            .where(`scopeCertificateClass.id IN ${memberClassIds(context)}`)
            .getQuery();
          context.qb.andWhere(`${context.alias}.courseId IN ${courses}`);
        },
        presentScopedRead: (rows, { manager }) => withFileNames(rows, manager),
      },
      classDocument: { scopeRead: byClass() },
      // Tài liệu: chỉ tài liệu gắn với lớp của người đăng nhập, kèm tên tệp.
      document: {
        scopeRead: (context) => {
          const documents = context.qb
            .subQuery()
            .select('scopeClassDocument.documentId')
            .from(ClassDocumentEntity, 'scopeClassDocument')
            .where(`scopeClassDocument.classId IN ${memberClassIds(context)}`)
            .getQuery();
          context.qb.andWhere(`${context.alias}.id IN ${documents}`);
        },
        presentScopedRead: (rows, { manager }) => withFileNames(rows, manager),
      },
      // Thông báo: chỉ của chính tài khoản đăng nhập, bất kể query userId.
      notification: {
        scopeRead: ({ qb, alias, user }) => {
          qb.andWhere(`${alias}.userId = :scopeNotificationUserId`, {
            scopeNotificationUserId: user.userId,
          });
        },
      },
    };
    for (const [resource, policy] of Object.entries(policies))
      crm.registerPolicy(resource, policy);
  }
}
