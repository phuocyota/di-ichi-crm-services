import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { CrmService } from 'src/crm/crm.service';
import { StudentEntity } from './student.entity';
import { CreateStudentDto, UpdateStudentDto } from './dto/create-student.dto';
import { GetStudentDto } from './dto/get-student.dto';

@Injectable()
export class StudentService {
  constructor(
    @InjectRepository(StudentEntity)
    readonly studentRepo: Repository<StudentEntity>,
    private readonly crmService: CrmService,
    private readonly dataSource: DataSource,
  ) {}

  create(dto: CreateStudentDto, user: JwtPayload) {
    return this.crmService.create('student', { ...dto }, user);
  }

  findAll(query: GetStudentDto) {
    return this.crmService.findAll('student', { ...query });
  }

  findOne(id: string) {
    return this.crmService.findOne('student', id);
  }

  async getSummary() {
    interface StatisticsRow {
      total_students: string;
      active_students: string;
      reserved_students: string;
      stopped_students: string;
      completed_students: string;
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

    const [statisticsRows, monthlyRows, courseRows, branchRows] =
      await Promise.all([
        this.dataSource.query<StatisticsRow[]>(`
          SELECT
            COUNT(*)::bigint AS total_students,
            COUNT(*) FILTER (WHERE LOWER(status) = 'active')::bigint AS active_students,
            COUNT(*) FILTER (WHERE LOWER(status) = 'reserved')::bigint AS reserved_students,
            COUNT(*) FILTER (WHERE LOWER(status) = 'stopped')::bigint AS stopped_students,
            COUNT(*) FILTER (WHERE LOWER(status) = 'completed')::bigint AS completed_students
          FROM student
          WHERE deleted_at IS NULL
        `),
        this.dataSource.query<MonthlyRow[]>(`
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
          GROUP BY months.month_start
          ORDER BY months.month_start
        `),
        this.dataSource.query<CourseRow[]>(`
          SELECT
            course.id AS course_id,
            course.name,
            COUNT(DISTINCT enrollment.student_id)::bigint AS value
          FROM course
          JOIN "class" ON "class".course_id = course.id
          JOIN enrollment ON enrollment.class_id = "class".id AND enrollment.is_current = true
          JOIN student ON student.id = enrollment.student_id AND student.deleted_at IS NULL
          GROUP BY course.id, course.name
          ORDER BY value DESC, course.name
        `),
        this.dataSource.query<BranchRow[]>(`
          SELECT
            branch.id AS branch_id,
            branch.name,
            COUNT(student.id)::bigint AS value
          FROM branch
          JOIN student ON student.branch_id = branch.id AND student.deleted_at IS NULL
          GROUP BY branch.id, branch.name
          ORDER BY value DESC, branch.name
        `),
      ]);

    const statistics = statisticsRows[0];
    const number = (value: string) => Number(value ?? 0);
    const activeStudents = number(statistics.active_students);
    const reservedStudents = number(statistics.reserved_students);
    const stoppedStudents = number(statistics.stopped_students);
    const completedStudents = number(statistics.completed_students);

    return {
      statistics: {
        totalStudents: number(statistics.total_students),
        activeStudents,
        reservedStudents,
        stoppedStudents,
        completedStudents,
      },
      charts: {
        statusDistribution: [
          { status: 'active', label: 'Đang học', value: activeStudents },
          { status: 'reserved', label: 'Bảo lưu', value: reservedStudents },
          { status: 'stopped', label: 'Đã nghỉ', value: stoppedStudents },
          {
            status: 'completed',
            label: 'Hoàn thành',
            value: completedStudents,
          },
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

  update(id: string, dto: UpdateStudentDto, user: JwtPayload) {
    return this.crmService.update('student', id, { ...dto }, user);
  }

  remove(id: string) {
    return this.crmService.remove('student', id);
  }
}
