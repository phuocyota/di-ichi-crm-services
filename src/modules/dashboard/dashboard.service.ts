import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { isAdministrator } from 'src/common/branch-scope/administrator';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { BaseService } from 'src/common/sql/base.service';
import { DataSource } from 'typeorm';
import { GetOverviewDashboardDto } from './dto/overview-dashboard.dto';

interface CandidateOverviewRow {
  id: string;
  name: string;
  note: string | null;
  created_at: Date | string;
  created_month: string;
  created_today: boolean;
  updated_today: boolean;
}

interface CandidateMetadata {
  callCount?: number;
  candidateStatus?: string;
  source?: string;
  nextAction?: string;
}

interface AppointmentSummaryRow {
  total: string;
  placement_test_count: string;
}

interface AppointmentOverviewRow {
  id: string;
  candidate_id: string | null;
  customer: string;
  phone: string | null;
  scheduled_at: Date | string;
  type: string;
  room: string | null;
  status: string;
}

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
export class DashboardService extends BaseService {
  constructor(private readonly dataSource: DataSource) {
    super();
  }

  async getOverview(query: GetOverviewDashboardDto, user: JwtPayload) {
    await this.ensureBranchAccess(query.branchId, user);
    const candidates = await this.dataSource.query<CandidateOverviewRow[]>(
      `
        SELECT
          id,
          name,
          note,
          created_at,
          TO_CHAR(created_at AT TIME ZONE $2, 'YYYY-MM') AS created_month,
          ((created_at AT TIME ZONE $2)::date = $3::date) AS created_today,
          ((updated_at AT TIME ZONE $2)::date = $3::date) AS updated_today
        FROM student
        WHERE branch_id = $1
          AND LOWER(status::text) = 'trial'
          AND deleted_at IS NULL
          AND ($4::uuid IS NULL OR assigned_sale_user_id = $4::uuid)
        ORDER BY created_at DESC
      `,
      [
        query.branchId,
        query.timezone,
        query.date,
        isAdministrator(user.userType) ? null : user.userId,
      ],
    );
    const [appointmentSummaryRows, appointments] = await Promise.all([
      this.dataSource.query<AppointmentSummaryRow[]>(
        `
          SELECT
            COUNT(*)::bigint AS total,
            COUNT(*) FILTER (
              WHERE type IN ('placement_test', 'Test đầu vào')
            )::bigint
              AS placement_test_count
          FROM candidate_appointment
          WHERE branch_id = $1
            AND (scheduled_at AT TIME ZONE $2)::date = $3::date
            AND status NOT IN ('cancelled', 'Đã hủy')
        `,
        [query.branchId, query.timezone, query.date],
      ),
      this.dataSource.query<AppointmentOverviewRow[]>(
        `
          SELECT
            appointment.id,
            appointment.candidate_id,
            COALESCE(appointment.customer, student.name) AS customer,
            COALESCE(appointment.phone, student.phone) AS phone,
            appointment.scheduled_at,
            appointment.type,
            COALESCE(appointment.room, room.name) AS room,
            appointment.status
          FROM candidate_appointment appointment
          LEFT JOIN student ON student.id = appointment.candidate_id
          LEFT JOIN room ON room.id = appointment.room_id
          WHERE appointment.branch_id = $1
            AND (appointment.scheduled_at AT TIME ZONE $2)::date = $3::date
            AND appointment.status NOT IN ('cancelled', 'Đã hủy')
          ORDER BY appointment.scheduled_at
          LIMIT $4
        `,
        [query.branchId, query.timezone, query.date, query.listLimit],
      ),
    ]);

    const records = candidates.map((candidate) => ({
      candidate,
      metadata: this.parseCandidateMetadata(candidate.note),
    }));
    const called = records.filter(
      ({ metadata }) => this.number(metadata.callCount) > 0,
    );
    const months = this.chartMonths(query.date, query.chartMonths);
    const calledByMonth = new Map<string, number>();
    for (const { candidate } of called) {
      calledByMonth.set(
        candidate.created_month,
        (calledByMonth.get(candidate.created_month) ?? 0) + 1,
      );
    }
    const appointmentSummary = appointmentSummaryRows[0];

    return {
      summary: {
        calledCandidates: {
          value: called.length,
          todayIncrease: called.filter(
            ({ candidate }) => candidate.updated_today,
          ).length,
        },
        newCandidates: {
          value: records.length,
          todayIncrease: records.filter(
            ({ candidate }) => candidate.created_today,
          ).length,
        },
        todayAppointments: {
          value: this.number(appointmentSummary?.total),
          placementTestCount: this.number(
            appointmentSummary?.placement_test_count,
          ),
        },
        pendingTasks: { value: 0, overdueCount: 0 },
      },
      calledCandidatesChart: months.map(({ key, label }) => ({
        month: label,
        value: calledByMonth.get(key) ?? 0,
      })),
      todayTasks: [],
      todayAppointments: appointments.map((appointment) => ({
        id: appointment.id,
        candidateId: appointment.candidate_id,
        customer: appointment.customer,
        phone: appointment.phone ?? '',
        scheduledAt: new Date(appointment.scheduled_at).toISOString(),
        type: this.appointmentTypeLabel(appointment.type),
        room: appointment.room ?? '',
        status: this.appointmentStatusLabel(appointment.status),
      })),
      newCandidates: records
        .slice(0, query.listLimit)
        .map(({ candidate, metadata }) => ({
          id: candidate.id,
          name: candidate.name,
          source: metadata.source ?? 'Chưa xác định',
          status: metadata.candidateStatus ?? 'Mới',
          nextAction: metadata.nextAction ?? 'Gọi tư vấn',
          createdAt: new Date(candidate.created_at).toISOString(),
        })),
    };
  }

  private async ensureBranchAccess(branchId: string, user: JwtPayload) {
    if (!isAdministrator(user.userType)) {
      const rows = await this.dataSource.query<Array<{ branch_id: string }>>(
        `
          SELECT staff.branch_id
          FROM "user"
          JOIN staff ON staff.id = "user".staff_id
          WHERE "user".id = $1
            AND staff.deleted_at IS NULL
        `,
        [user.userId],
      );
      if (!rows[0] || rows[0].branch_id !== branchId) {
        throw new ForbiddenException(
          'Bạn không có quyền xem dashboard của chi nhánh này',
        );
      }
    }

    const branches = await this.dataSource.query<Array<{ id: string }>>(
      `SELECT id FROM branch WHERE id = $1 AND LOWER(status) = 'active'`,
      [branchId],
    );
    if (!branches[0]) {
      throw new NotFoundException(
        'Chi nhánh không tồn tại hoặc chưa hoạt động',
      );
    }
  }

  private parseCandidateMetadata(note: string | null): CandidateMetadata {
    if (!note) return {};
    try {
      const value: unknown = JSON.parse(note);
      if (!value || typeof value !== 'object' || Array.isArray(value))
        return {};
      const metadata = value as Record<string, unknown>;
      return {
        callCount:
          typeof metadata.callCount === 'number'
            ? metadata.callCount
            : undefined,
        candidateStatus:
          typeof metadata.candidateStatus === 'string'
            ? metadata.candidateStatus
            : undefined,
        source:
          typeof metadata.source === 'string' ? metadata.source : undefined,
        nextAction:
          typeof metadata.nextAction === 'string'
            ? metadata.nextAction
            : undefined,
      };
    } catch {
      return {};
    }
  }

  private appointmentTypeLabel(type: string): string {
    return (
      {
        consultation: 'Tư vấn',
        placement_test: 'Test đầu vào',
        follow_up: 'Chăm sóc lại',
        other: 'Khác',
      }[type] ?? type
    );
  }

  private appointmentStatusLabel(status: string): string {
    return (
      {
        scheduled: 'Đã lên lịch',
        confirmed: 'Đã xác nhận',
        completed: 'Đã hoàn thành',
        cancelled: 'Đã hủy',
        no_show: 'Không đến',
      }[status] ?? status
    );
  }

  private chartMonths(date: string, count: number) {
    const [year, month] = date.split('-').map(Number);
    return Array.from({ length: count }, (_, index) => {
      const value = new Date(Date.UTC(year, month - count + index, 1));
      const valueMonth = value.getUTCMonth() + 1;
      return {
        key: `${value.getUTCFullYear()}-${String(valueMonth).padStart(2, '0')}`,
        label: `T${valueMonth}`,
      };
    });
  }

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
        (SELECT COUNT(*) FROM student WHERE LOWER(status::text) = 'active' AND deleted_at IS NULL)::bigint AS active_students,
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
        SELECT id AS student_id, LOWER(status::text) AS stage
        FROM student
        WHERE created_at >= date_trunc('month', CURRENT_DATE)
          AND deleted_at IS NULL
        UNION ALL
        SELECT student_id, LOWER(to_status::text) AS stage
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
      WHERE LOWER(student.status::text) = 'active' AND student.deleted_at IS NULL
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
      WHERE LOWER(status::text) = 'active' AND deleted_at IS NULL
      GROUP BY 1
      ORDER BY count DESC, name
    `);
  }

  private getBranchDistribution() {
    return this.dataSource.query<BranchCountRow[]>(`
      SELECT branch.id, branch.name, COUNT(student.id)::bigint AS count
      FROM branch
      JOIN student ON student.branch_id = branch.id
        AND LOWER(student.status::text) = 'active'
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
            WHERE LOWER(status::text) = 'active' AND deleted_at IS NULL AND birth_date IS NOT NULL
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
