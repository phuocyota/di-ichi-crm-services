import { UserType } from 'src/common/enum/user-type.enum';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { DEMO_BRANCH_CODE_PATTERN } from 'src/common/branch-scope/demo-branch';
import {
  BaseService,
  CrudPage,
  ResourceCrudArguments,
} from 'src/common/sql/base.service';
import { CrmService } from 'src/crm/crm.service';
import { DataSource, In, IsNull, Repository } from 'typeorm';
import { StudentStatus } from 'src/common/enum/student-status.enum';
import { BranchEntity } from '../branch/branch.entity';
import { StudentGuardianEntity } from '../student-guardian/student-guardian.entity';
import { TransferStudentBranchDto } from './dto/student-operations.dto';
import { resolveStudentSale } from './student-sale.helper';
import { UserAccountEntity } from '../user-account/user-account.entity';
import { CreateStudentDto, UpdateStudentDto } from './dto/create-student.dto';
import { GetStudentDto } from './dto/get-student.dto';
import { StudentResourcePolicy } from './student-resource.policy';
import { StudentEntity } from './student.entity';

@Injectable()
export class StudentService extends BaseService<
  Record<string, unknown>,
  CrudPage<Record<string, unknown>>,
  ResourceCrudArguments<CreateStudentDto, UpdateStudentDto, GetStudentDto>
> {
  constructor(
    @InjectRepository(StudentEntity)
    readonly studentRepo: Repository<StudentEntity>,
    crmService: CrmService,
    private readonly dataSource: DataSource,
    private readonly operations: StudentResourcePolicy,
  ) {
    super({ resource: 'student', engine: crmService });
  }

  assignSale(id: string, saleUserId: string | null, user: JwtPayload) {
    return super.update(id, { assignedSaleUserId: saleUserId }, user);
  }

  /**
   * Chuyển ứng viên (kèm phụ huynh) sang chi nhánh khác, ví dụ từ "Hệ thống" về chi nhánh thật.
   * Từ chối khi ứng viên đã có dữ liệu khác (lịch hẹn, chăm sóc, lớp, học phí...) vì các bản ghi đó
   * thuộc chi nhánh cũ.
   */
  async transferBranch(
    id: string,
    dto: TransferStudentBranchDto,
    user: JwtPayload,
  ) {
    return this.dataSource.transaction(async (manager) => {
      const studentRepo = manager.getRepository(StudentEntity);
      const student = await studentRepo.findOne({
        where: { id, deletedAt: IsNull() },
      });
      if (!student) throw new NotFoundException('Học viên không tồn tại.');
      if (student.status !== StudentStatus.TRIAL)
        throw new BadRequestException(
          'Chỉ chuyển chi nhánh cho ứng viên (học thử).',
        );
      if (student.branchId === dto.branchId)
        throw new BadRequestException('Ứng viên đã ở chi nhánh này.');
      const branch = await manager
        .getRepository(BranchEntity)
        .findOne({ where: { id: dto.branchId } });
      if (!branch || branch.status?.toLowerCase() !== 'active')
        throw new BadRequestException('Chi nhánh không hợp lệ.');
      const rules = await manager.query<
        Array<{ source_table: string; source_column: string; json_key: string }>
      >(
        `SELECT source_table, source_column, json_key FROM branch_security.reference_rule
         WHERE target_table = 'student' AND source_table <> 'student_guardian'`,
      );
      for (const rule of rules) {
        const column = `"${rule.source_column}"`;
        const [used] = await manager.query<unknown[]>(
          rule.json_key
            ? `SELECT 1 FROM public."${rule.source_table}" WHERE ${column}->>$2 = $1 LIMIT 1`
            : `SELECT 1 FROM public."${rule.source_table}" WHERE ${column}::text = $1 LIMIT 1`,
          rule.json_key ? [id, rule.json_key] : [id],
        );
        if (used)
          throw new BadRequestException(
            'Ứng viên đã có dữ liệu ở chi nhánh hiện tại (lịch hẹn, chăm sóc, lớp, học phí...), không chuyển được.',
          );
      }
      student.assignedSaleUserId = await resolveStudentSale(
        manager,
        user,
        branch.id,
        dto.saleUserId ?? null,
        false,
      );
      student.branchId = branch.id;
      student.scopeBranchId = branch.id;
      const saved = await studentRepo.save(student);
      const guardianRepo = manager.getRepository(StudentGuardianEntity);
      const guardians = await guardianRepo.find({ where: { studentId: id } });
      for (const guardian of guardians) guardian.scopeBranchId = branch.id;
      await guardianRepo.save(guardians);
      return {
        id: saved.id,
        code: saved.code,
        branchId: saved.branchId,
        assignedSaleUserId: saved.assignedSaleUserId ?? null,
      };
    });
  }

  getSaleOptions(branchId: string) {
    return this.dataSource.query<
      Array<{ userId: string; staffId: string; name: string; branchId: string }>
    >(
      `SELECT account.id AS "userId", staff.id AS "staffId", staff.name, staff.branch_id AS "branchId"
       FROM "user" account JOIN staff ON staff.id = account.staff_id
       WHERE account.status::text = 'ACTIVE' AND REGEXP_REPLACE(UPPER(BTRIM(staff.type)), '[[:space:]-]+', '_', 'g') = 'KINH_DOANH'
         AND account.locked_at IS NULL
         AND NOT EXISTS (SELECT 1 FROM user_role membership JOIN role ON role.id = membership.role_id WHERE membership.user_id = account.id AND role.code = 'super_admin')
         AND LOWER(staff.status::text) = 'active' AND staff.deleted_at IS NULL
         AND staff.branch_id = $1::uuid ORDER BY staff.name, account.id`,
      [branchId],
    );
  }

  async findAll(query: GetStudentDto, user?: JwtPayload) {
    const page = await super.findAll({ ...query }, user);
    // Giáo viên chỉ nhận các cột được phép; không kèm thông tin tài khoản học viên.
    if (user?.userType === UserType.TEACHER) return page;
    return { ...page, data: await this.withAccountInfo(page.data) };
  }

  async findOne(id: string) {
    const student = await super.findOne(id);
    return (await this.withAccountInfo([student]))[0];
  }

  createAccount(id: string, email: string, user: JwtPayload) {
    return this.operations.createStudentAccount(id, email, user);
  }

  private async withAccountInfo(students: Record<string, unknown>[]) {
    const ids = students.flatMap((s) =>
      typeof s.id === 'string' ? [s.id] : [],
    );
    const accounts = ids.length
      ? await this.dataSource.getRepository(UserAccountEntity).find({
          where: { studentId: In(ids) },
          select: { id: true, studentId: true, email: true },
        })
      : [];
    return students.map((student) => {
      const account = accounts.find((a) => a.studentId === student.id);
      return {
        ...student,
        hasAccount: !!account,
        accountId: account?.id ?? null,
        loginEmail: account?.email ?? null,
      };
    });
  }

  async getSummary(user?: JwtPayload) {
    interface StatisticsRow {
      total_students: string;
      trial_students: string;
      active_students: string;
      potential_students: string;
      reserved_students: string;
      stopped_students: string;
    }
    interface MonthlyRow {
      label: string;
      value: string;
    }
    interface CourseRow {
      course_id: string;
      name: string;
      value: string;
    }
    interface BranchRow {
      branch_id: string;
      name: string;
      value: string;
    }

    // Super admin không tính học viên của chi nhánh demo.
    const demo =
      user?.userType === UserType.SUPER_ADMIN
        ? [DEMO_BRANCH_CODE_PATTERN]
        : [null];
    const [statisticsRows, monthlyRows, courseRows, branchRows] =
      await Promise.all([
        this.dataSource.query<StatisticsRow[]>(
          `
          SELECT
            COUNT(*)::bigint AS total_students,
            COUNT(*) FILTER (WHERE LOWER(status::text) = 'trial')::bigint AS trial_students,
            COUNT(*) FILTER (WHERE LOWER(status::text) = 'active')::bigint AS active_students,
            COUNT(*) FILTER (WHERE LOWER(status::text) = 'potential')::bigint AS potential_students,
            COUNT(*) FILTER (WHERE LOWER(status::text) = 'reserved')::bigint AS reserved_students,
            COUNT(*) FILTER (WHERE LOWER(status::text) = 'stopped')::bigint AS stopped_students
          FROM student
          WHERE deleted_at IS NULL
            AND ($1::text IS NULL OR NOT EXISTS (SELECT 1 FROM branch demo WHERE demo.id = student.branch_id AND demo.code LIKE $1::text))
        `,
          demo,
        ),
        this.dataSource.query<MonthlyRow[]>(
          `
          WITH months AS (
            SELECT generate_series(
              date_trunc('month', CURRENT_DATE) - interval '5 months',
              date_trunc('month', CURRENT_DATE),
              interval '1 month'
            ) AS month_start
          )
          SELECT
            'T' || EXTRACT(MONTH FROM months.month_start)::int AS label,
            COUNT(student.id)::bigint AS value
          FROM months
          LEFT JOIN student ON student.deleted_at IS NULL
            AND COALESCE(student.enrollment_date, student.created_at::date) >= months.month_start::date
            AND COALESCE(student.enrollment_date, student.created_at::date) < (months.month_start + interval '1 month')::date
            AND ($1::text IS NULL OR NOT EXISTS (SELECT 1 FROM branch demo WHERE demo.id = student.branch_id AND demo.code LIKE $1::text))
          GROUP BY months.month_start
          ORDER BY months.month_start
        `,
          demo,
        ),
        this.dataSource.query<CourseRow[]>(
          `
          SELECT
            course.id AS course_id,
            course.name,
            COUNT(DISTINCT enrollment.student_id)::bigint AS value
          FROM course
          JOIN "class" ON "class".course_id = course.id
          JOIN enrollment ON enrollment.class_id = "class".id AND enrollment.is_current = true
          JOIN student ON student.id = enrollment.student_id AND student.deleted_at IS NULL
            AND ($1::text IS NULL OR NOT EXISTS (SELECT 1 FROM branch demo WHERE demo.id = student.branch_id AND demo.code LIKE $1::text))
          GROUP BY course.id, course.name
          ORDER BY value DESC, course.name
        `,
          demo,
        ),
        this.dataSource.query<BranchRow[]>(
          `
          SELECT
            branch.id AS branch_id,
            branch.name,
            COUNT(student.id)::bigint AS value
          FROM branch
          JOIN student ON student.branch_id = branch.id AND student.deleted_at IS NULL
          WHERE ($1::text IS NULL OR branch.code NOT LIKE $1::text)
          GROUP BY branch.id, branch.name
          ORDER BY value DESC, branch.name
        `,
          demo,
        ),
      ]);

    const statistics = statisticsRows[0];
    const number = (value: string) => Number(value ?? 0);
    const trialStudents = number(statistics.trial_students);
    const activeStudents = number(statistics.active_students);
    const potentialStudents = number(statistics.potential_students);
    const reservedStudents = number(statistics.reserved_students);
    const stoppedStudents = number(statistics.stopped_students);

    return {
      statistics: {
        totalStudents: number(statistics.total_students),
        trialStudents,
        activeStudents,
        potentialStudents,
        reservedStudents,
        stoppedStudents,
      },
      charts: {
        statusDistribution: [
          { status: 'trial', label: 'Học thử', value: trialStudents },
          { status: 'active', label: 'Đang học', value: activeStudents },
          {
            status: 'potential',
            label: 'Tiềm năng',
            value: potentialStudents,
          },
          { status: 'reserved', label: 'Bảo lưu', value: reservedStudents },
          { status: 'stopped', label: 'Đã nghỉ', value: stoppedStudents },
        ],
        monthlyEnrollment: monthlyRows.map((row) => ({
          label: row.label,
          value: number(row.value),
        })),
        courseDistribution: courseRows.map((row) => ({
          courseId: row.course_id,
          name: row.name,
          value: number(row.value),
        })),
        branchDistribution: branchRows.map((row) => ({
          branchId: row.branch_id,
          name: row.name,
          value: number(row.value),
        })),
      },
    };
  }
}
