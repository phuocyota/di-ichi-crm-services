import { Injectable } from '@nestjs/common';
import { DataSource } from 'typeorm';

interface SummaryRow {
  active_students: string;
  new_students: string;
  active_classes: string;
  teachers: string;
  monthly_revenue: string;
  tuition_debt: string;
  attended: string;
  expected_attendance: string;
  unmarked_homework: string;
  today_classes: string;
}

interface CountRow {
  name: string;
  count: string;
}

interface BranchCountRow extends CountRow {
  id: string;
}

interface RevenueRow {
  label: string;
  revenue: string;
}

interface FunnelRow {
  leads: string;
  trials: string;
  enrolled: string;
}

interface ClassStatusRow {
  upcoming: string;
  active: string;
  finishing: string;
}

interface WidgetRow {
  student_birthday: string;
  class_starting: string;
  tuition_due: string;
  notification: string;
}

@Injectable()
export class DashboardService {
  constructor(private readonly dataSource: DataSource) {}

  async getAdminDashboard(userId: string) {
    const [
      summaryRows,
      revenueRows,
      funnelRows,
      levelRows,
      ageRows,
      branchRows,
      classStatusRows,
      widgetRows,
    ] = await Promise.all([
      this.getSummary(),
      this.getRevenueSeries(),
      this.getAdmissionFunnel(),
      this.getLevelDistribution(),
      this.getAgeDistribution(),
      this.getBranchDistribution(),
      this.getClassStatus(),
      this.getWidgets(userId),
    ]);

    const summary = summaryRows[0];
    const funnel = funnelRows[0];
    const classStatus = classStatusRows[0];
    const widgets = widgetRows[0];
    const leads = this.number(funnel.leads);
    const enrolled = this.number(funnel.enrolled);
    const expectedAttendance = this.number(summary.expected_attendance);
    const attendanceRate = expectedAttendance
      ? Math.min(
          100,
          Math.round(
            (this.number(summary.attended) / expectedAttendance) * 100,
          ),
        )
      : 0;
    const unmarkedHomework = this.number(summary.unmarked_homework);

    return {
      summary: {
        activeStudents: this.number(summary.active_students),
        newStudents: this.number(summary.new_students),
        activeClasses: this.number(summary.active_classes),
        teachers: this.number(summary.teachers),
        monthlyRevenue: this.number(summary.monthly_revenue),
        tuitionDebt: this.number(summary.tuition_debt),
        attendanceRate,
        unmarkedHomework,
        todayClasses: this.number(summary.today_classes),
        conversionRate: leads ? Math.round((enrolled / leads) * 100) : 0,
      },
      revenueSeries: revenueRows.map((row) => ({
        label: row.label,
        revenue: this.number(row.revenue),
      })),
      admissionFunnel: [
        { stage: 'lead', label: 'Lead', value: leads },
        {
          stage: 'trial',
          label: 'Đăng ký học thử',
          value: this.number(funnel.trials),
        },
        {
          stage: 'enrolled',
          label: 'Chuyển thành học viên',
          value: enrolled,
        },
      ],
      studentDistribution: {
        levels: this.toPercentageDistribution(levelRows),
        ages: this.toPercentageDistribution(ageRows),
        branches: this.toBranchPercentageDistribution(branchRows),
      },
      classStatus: [
        { status: 'upcoming', value: this.number(classStatus.upcoming) },
        { status: 'active', value: this.number(classStatus.active) },
        { status: 'finishing', value: this.number(classStatus.finishing) },
      ],
      todayWidgets: [
        {
          type: 'student_birthday',
          value: this.number(widgets.student_birthday),
          note: 'Gửi lời chúc và ưu đãi chăm sóc',
        },
        {
          type: 'class_starting',
          value: this.number(widgets.class_starting),
          note: 'Lớp bắt đầu trong 30 phút',
        },
        {
          type: 'unmarked_homework',
          value: unmarkedHomework,
          note: 'Bài tập cần chấm',
        },
        {
          type: 'tuition_due',
          value: this.number(widgets.tuition_due),
          note: 'Học phí đến hạn hôm nay',
        },
        {
          type: 'admission_appointment',
          value: 0,
          note: 'Lịch hẹn tuyển sinh',
        },
        {
          type: 'notification',
          value: this.number(widgets.notification),
          note: 'Thông báo chưa đọc',
        },
      ],
    };
  }

  private getSummary() {
    return this.dataSource.query<SummaryRow[]>(`
      WITH attendance AS (
        SELECT
          COUNT(ar.id)::bigint AS attended,
          (
            SELECT COUNT(*)::bigint
            FROM schedule s
            JOIN enrollment e ON e.class_id = s.class_id
              AND e.enrolled_at <= s.start_at::date
              AND (e.ended_at IS NULL OR e.ended_at >= s.start_at::date)
            WHERE s.status <> 'cancelled'
              AND s.start_at >= date_trunc('month', CURRENT_DATE)
              AND s.start_at < NOW()
          ) AS expected_attendance
        FROM attendance_record ar
        JOIN schedule s ON s.id = ar.schedule_id
        WHERE s.status <> 'cancelled'
          AND s.start_at >= date_trunc('month', CURRENT_DATE)
          AND s.start_at < NOW()
      )
      SELECT
        (SELECT COUNT(*) FROM student WHERE LOWER(status) = 'active' AND deleted_at IS NULL)::bigint AS active_students,
        (SELECT COUNT(*) FROM student WHERE enrollment_date >= date_trunc('month', CURRENT_DATE)::date AND deleted_at IS NULL)::bigint AS new_students,
        (SELECT COUNT(*) FROM "class" WHERE LOWER(status) = 'active' AND deleted_at IS NULL)::bigint AS active_classes,
        (SELECT COUNT(*) FROM staff WHERE LOWER(type) IN ('teacher', 'giao_vien', 'giáo viên') AND LOWER(status) = 'active' AND deleted_at IS NULL)::bigint AS teachers,
        (SELECT COALESCE(SUM(amount), 0) FROM payment WHERE status = 'successful' AND paid_at >= date_trunc('month', CURRENT_DATE)::date)::bigint AS monthly_revenue,
        (SELECT COALESCE(SUM(debt_amount), 0) FROM finance_transaction WHERE status IN ('partial', 'debt', 'overdue'))::bigint AS tuition_debt,
        attendance.attended,
        attendance.expected_attendance,
        (SELECT COUNT(*) FROM homework_submission WHERE status IN ('submitted', 'late') AND marked_by IS NULL)::bigint AS unmarked_homework,
        (SELECT COUNT(*) FROM schedule WHERE start_at::date = CURRENT_DATE AND status <> 'cancelled')::bigint AS today_classes
      FROM attendance
    `);
  }

  private getRevenueSeries() {
    return this.dataSource.query<RevenueRow[]>(`
      WITH months AS (
        SELECT generate_series(
          date_trunc('month', CURRENT_DATE) - interval '5 months',
          date_trunc('month', CURRENT_DATE),
          interval '1 month'
        ) AS month_start
      )
      SELECT
        'T' || EXTRACT(MONTH FROM months.month_start)::int AS label,
        COALESCE(SUM(payment.amount), 0)::bigint AS revenue
      FROM months
      LEFT JOIN payment ON payment.status = 'successful'
        AND payment.paid_at >= months.month_start::date
        AND payment.paid_at < (months.month_start + interval '1 month')::date
      GROUP BY months.month_start
      ORDER BY months.month_start
    `);
  }

  private getAdmissionFunnel() {
    return this.dataSource.query<FunnelRow[]>(`
      WITH current_month_stages AS (
        SELECT id AS student_id, LOWER(status) AS stage
        FROM student
        WHERE created_at >= date_trunc('month', CURRENT_DATE)
          AND deleted_at IS NULL
        UNION ALL
        SELECT student_id, LOWER(to_status) AS stage
        FROM student_status_history
        WHERE created_at >= date_trunc('month', CURRENT_DATE)
      )
      SELECT
        COUNT(DISTINCT student_id) FILTER (WHERE stage IN ('lead', 'prospect'))::bigint AS leads,
        COUNT(DISTINCT student_id) FILTER (WHERE stage IN ('trial', 'trial_registered'))::bigint AS trials,
        (SELECT COUNT(DISTINCT student_id) FROM enrollment WHERE enrolled_at >= date_trunc('month', CURRENT_DATE)::date)::bigint AS enrolled
      FROM current_month_stages
    `);
  }

  private getLevelDistribution() {
    return this.dataSource.query<CountRow[]>(`
      SELECT COALESCE(course.level, 'Chưa phân loại') AS name, COUNT(DISTINCT student.id)::bigint AS count
      FROM student
      JOIN enrollment ON enrollment.student_id = student.id AND enrollment.is_current = true
      JOIN "class" ON "class".id = enrollment.class_id
      JOIN course ON course.id = "class".course_id
      WHERE LOWER(student.status) = 'active' AND student.deleted_at IS NULL
      GROUP BY COALESCE(course.level, 'Chưa phân loại')
      ORDER BY count DESC, name
    `);
  }

  private getAgeDistribution() {
    return this.dataSource.query<CountRow[]>(`
      SELECT
        CASE
          WHEN birth_date IS NULL THEN 'Chưa cập nhật'
          WHEN EXTRACT(YEAR FROM age(CURRENT_DATE, birth_date)) < 6 THEN 'Dưới 6 tuổi'
          WHEN EXTRACT(YEAR FROM age(CURRENT_DATE, birth_date)) <= 10 THEN '6-10 tuổi'
          WHEN EXTRACT(YEAR FROM age(CURRENT_DATE, birth_date)) <= 15 THEN '11-15 tuổi'
          WHEN EXTRACT(YEAR FROM age(CURRENT_DATE, birth_date)) <= 18 THEN '16-18 tuổi'
          ELSE 'Trên 18 tuổi'
        END AS name,
        COUNT(*)::bigint AS count
      FROM student
      WHERE LOWER(status) = 'active' AND deleted_at IS NULL
      GROUP BY 1
      ORDER BY count DESC, name
    `);
  }

  private getBranchDistribution() {
    return this.dataSource.query<BranchCountRow[]>(`
      SELECT branch.id, branch.name, COUNT(student.id)::bigint AS count
      FROM branch
      JOIN student ON student.branch_id = branch.id
        AND LOWER(student.status) = 'active'
        AND student.deleted_at IS NULL
      GROUP BY branch.id, branch.name
      ORDER BY count DESC, branch.name
    `);
  }

  private getClassStatus() {
    return this.dataSource.query<ClassStatusRow[]>(`
      SELECT
        COUNT(*) FILTER (
          WHERE LOWER(status) = 'upcoming' OR start_date > CURRENT_DATE
        )::bigint AS upcoming,
        COUNT(*) FILTER (
          WHERE LOWER(status) = 'active'
            AND start_date <= CURRENT_DATE
            AND end_date > CURRENT_DATE + 30
        )::bigint AS active,
        COUNT(*) FILTER (
          WHERE LOWER(status) = 'finishing'
            OR (LOWER(status) = 'active' AND end_date BETWEEN CURRENT_DATE AND CURRENT_DATE + 30)
        )::bigint AS finishing
      FROM "class"
      WHERE deleted_at IS NULL
    `);
  }

  private getWidgets(userId: string) {
    return this.dataSource.query<WidgetRow[]>(
      `
        SELECT
          (SELECT COUNT(*) FROM student
            WHERE LOWER(status) = 'active' AND deleted_at IS NULL AND birth_date IS NOT NULL
              AND EXTRACT(MONTH FROM birth_date) = EXTRACT(MONTH FROM CURRENT_DATE)
              AND EXTRACT(DAY FROM birth_date) = EXTRACT(DAY FROM CURRENT_DATE))::bigint AS student_birthday,
          (SELECT COUNT(*) FROM schedule
            WHERE status IN ('active', 'upcoming')
              AND start_at >= NOW() AND start_at <= NOW() + interval '30 minutes')::bigint AS class_starting,
          (SELECT COUNT(*) FROM finance_transaction
            WHERE due_date = CURRENT_DATE AND debt_amount > 0 AND status <> 'cancelled')::bigint AS tuition_due,
          (SELECT COUNT(*) FROM notification WHERE user_id = $1 AND read_at IS NULL)::bigint AS notification
      `,
      [userId],
    );
  }

  private toPercentageDistribution(rows: CountRow[]) {
    const total = rows.reduce((sum, row) => sum + this.number(row.count), 0);
    return rows.map((row) => ({
      name: row.name,
      value: total ? Math.round((this.number(row.count) / total) * 100) : 0,
    }));
  }

  private toBranchPercentageDistribution(rows: BranchCountRow[]) {
    const total = rows.reduce((sum, row) => sum + this.number(row.count), 0);
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      value: total ? Math.round((this.number(row.count) / total) * 100) : 0,
    }));
  }

  private number(value: string | number | null | undefined): number {
    const number = Number(value ?? 0);
    return Number.isFinite(number) ? number : 0;
  }
}
