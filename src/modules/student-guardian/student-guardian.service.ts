import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import type { JwtPayload } from 'src/common/interface/jwt-payload.interface';
import { CrmService } from 'src/crm/crm.service';
import { StudentGuardianEntity } from './student-guardian.entity';
import {
  CreateStudentGuardianDto,
  UpdateStudentGuardianDto,
} from './dto/create-student-guardian.dto';
import { GetStudentGuardianDto } from './dto/get-student-guardian.dto';

@Injectable()
export class StudentGuardianService {
  constructor(
    @InjectRepository(StudentGuardianEntity)
    readonly studentGuardianRepo: Repository<StudentGuardianEntity>,
    private readonly crmService: CrmService,
    private readonly dataSource: DataSource,
  ) {}

  create(dto: CreateStudentGuardianDto, user: JwtPayload) {
    return this.crmService.create('studentGuardian', { ...dto }, user);
  }

  findAll(query: GetStudentGuardianDto) {
    return this.crmService.findAll('studentGuardian', { ...query });
  }

  findOne(id: string) {
    return this.crmService.findOne('studentGuardian', id);
  }

  async getSummary() {
    interface StatisticsRow {
      total_guardians: string;
      active_guardians: string;
      debt_guardians: string;
      good_guardians: string;
    }
    interface CommunicationRow {
      month: string;
      messages: string;
    }
    interface PaymentRow {
      branch: string;
      paid: string;
      debt: string;
    }
    interface ActivityRow {
      id: string;
      title: string;
      parent: string;
      time: Date | string;
      delivery_status: string;
    }

    const [statisticsRows, communicationRows, paymentRows, activityRows] =
      await Promise.all([
        this.dataSource.query<StatisticsRow[]>(`
          SELECT
            COUNT(*)::bigint AS total_guardians,
            COUNT(*) FILTER (WHERE LOWER(student.status::text) = 'active')::bigint AS active_guardians,
            COUNT(*) FILTER (
              WHERE EXISTS (
                SELECT 1 FROM finance_transaction
                WHERE finance_transaction.student_id = guardian.student_id
                  AND finance_transaction.debt_amount > 0
                  AND finance_transaction.status <> 'cancelled'
              )
            )::bigint AS debt_guardians,
            COUNT(*) FILTER (
              WHERE LOWER(student.status::text) = 'active'
                AND NOT EXISTS (
                  SELECT 1 FROM finance_transaction
                  WHERE finance_transaction.student_id = guardian.student_id
                    AND finance_transaction.debt_amount > 0
                    AND finance_transaction.status <> 'cancelled'
                )
            )::bigint AS good_guardians
          FROM student_guardian guardian
          JOIN student ON student.id = guardian.student_id
          WHERE student.deleted_at IS NULL
        `),
        this.dataSource.query<CommunicationRow[]>(`
          WITH months AS (
            SELECT generate_series(
              date_trunc('month', CURRENT_DATE) - interval '5 months',
              date_trunc('month', CURRENT_DATE),
              interval '1 month'
            ) AS month_start
          )
          SELECT
            'T' || EXTRACT(MONTH FROM months.month_start)::int AS month,
            COUNT(DISTINCT recipient.id)::bigint AS messages
          FROM months
          LEFT JOIN message_recipient recipient
            ON LOWER(recipient.recipient_type) IN ('studentguardian', 'student_guardian', 'guardian')
            AND COALESCE(recipient.delivered_at, recipient.created_at) >= months.month_start
            AND COALESCE(recipient.delivered_at, recipient.created_at) < months.month_start + interval '1 month'
          GROUP BY months.month_start
          ORDER BY months.month_start
        `),
        this.dataSource.query<PaymentRow[]>(`
          WITH paid_by_branch AS (
            SELECT ft.branch_id, COALESCE(SUM(payment.amount), 0)::bigint AS paid
            FROM payment
            JOIN finance_transaction ft ON ft.id = payment.transaction_id
            WHERE payment.status = 'successful'
            GROUP BY ft.branch_id
          ), debt_by_branch AS (
            SELECT branch_id, COALESCE(SUM(debt_amount), 0)::bigint AS debt
            FROM finance_transaction
            WHERE status <> 'cancelled'
            GROUP BY branch_id
          )
          SELECT
            branch.name AS branch,
            COALESCE(paid_by_branch.paid, 0)::bigint AS paid,
            COALESCE(debt_by_branch.debt, 0)::bigint AS debt
          FROM branch
          LEFT JOIN paid_by_branch ON paid_by_branch.branch_id = branch.id
          LEFT JOIN debt_by_branch ON debt_by_branch.branch_id = branch.id
          WHERE COALESCE(paid_by_branch.paid, 0) > 0 OR COALESCE(debt_by_branch.debt, 0) > 0
          ORDER BY branch.name
        `),
        this.dataSource.query<ActivityRow[]>(`
          SELECT
            recipient.id,
            job.title,
            guardian.name AS parent,
            COALESCE(recipient.delivered_at, recipient.created_at) AS time,
            recipient.delivery_status
          FROM message_recipient recipient
          JOIN message_job job ON job.id = recipient.message_job_id
          JOIN student_guardian guardian ON guardian.id = recipient.recipient_id
          WHERE LOWER(recipient.recipient_type) IN ('studentguardian', 'student_guardian', 'guardian')
          ORDER BY COALESCE(recipient.delivered_at, recipient.created_at) DESC
          LIMIT 10
        `),
      ]);

    const statistics = statisticsRows[0];
    const number = (value: string) => Number(value ?? 0);
    const totalGuardians = number(statistics.total_guardians);
    const activeGuardians = number(statistics.active_guardians);
    const debtGuardians = number(statistics.debt_guardians);
    const goodGuardians = number(statistics.good_guardians);
    const careNeededGuardians = 0;
    const percentage = (value: number) =>
      totalGuardians ? Math.round((value / totalGuardians) * 100) : 0;

    return {
      statistics: {
        totalGuardians,
        activeGuardians,
        careNeededGuardians,
        debtGuardians,
      },
      charts: {
        communication: communicationRows.map((row) => ({
          month: row.month,
          calls: 0,
          messages: number(row.messages),
          meetings: 0,
        })),
        statusDistribution: [
          {
            name: 'Đồng hành tốt',
            value: percentage(goodGuardians),
            fill: '#10b981',
          },
          {
            name: 'Cần chăm sóc',
            value: percentage(careNeededGuardians),
            fill: '#f59e0b',
          },
          {
            name: 'Có công nợ',
            value: percentage(debtGuardians),
            fill: '#ef4444',
          },
        ],
        paymentByBranch: paymentRows.map((row) => ({
          branch: row.branch,
          paid: number(row.paid),
          debt: number(row.debt),
        })),
      },
      recentCareActivities: activityRows.map((row) => ({
        id: row.id,
        type: 'message',
        title: row.title,
        parent: row.parent,
        time: new Date(row.time).toISOString(),
        status: this.deliveryStatusLabel(row.delivery_status),
      })),
    };
  }

  private deliveryStatusLabel(status: string): string {
    return (
      {
        queued: 'Đang chờ',
        sent: 'Đã gửi',
        delivered: 'Đã nhận',
        failed: 'Thất bại',
      }[status] ?? status
    );
  }

  update(id: string, dto: UpdateStudentGuardianDto, user: JwtPayload) {
    return this.crmService.update('studentGuardian', id, { ...dto }, user);
  }

  remove(id: string) {
    return this.crmService.remove('studentGuardian', id);
  }
}
